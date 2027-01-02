import { trackMiniAppEvent } from '@/services/analytics'
const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const STATUS_ENDPOINT = `${API_BASE}/api/subscription/status`
const INVOICE_ENDPOINT = `${API_BASE}/api/subscription/invoice`

export interface SubscriptionPlan {
  id: 'monthly'
  title: string
  priceStars: number
}

export interface SubscriptionState {
  active: boolean
  priceStars: number
  loaded: boolean
  isChecking: boolean
}

export type SubscriptionDebugState = {
  initDataLen: number
  userId: number | null
  hasOpenInvoice: boolean
  lastStatus: string
}

type Listener = (state: SubscriptionState) => void

class SubscriptionService {
  private isSubscribed = false
  private priceStars = 500
  private loaded = false
  private isChecking = false
  private lastStatus = 'idle'
  private inflightCheck: Promise<boolean> | null = null
  private inflightPurchase: Promise<boolean> | null = null
  private listeners: Set<Listener> = new Set()

  public getState(): SubscriptionState {
    return {
      active: this.isSubscribed,
      priceStars: this.priceStars,
      loaded: this.loaded,
      isChecking: this.isChecking,
    }
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.getState())
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify() {
    const snapshot = this.getState()
    this.listeners.forEach((fn) => fn(snapshot))
  }

  private getInitData(): string {
    return window.Telegram?.WebApp?.initData || ''
  }

  public get debugState(): SubscriptionDebugState {
    const tg = window.Telegram?.WebApp
    return {
      initDataLen: (tg?.initData || '').length,
      userId: tg?.initDataUnsafe?.user?.id ?? null,
      hasOpenInvoice: typeof tg?.openInvoice === 'function',
      lastStatus: this.lastStatus,
    }
  }

  public get monthlyPriceStars(): number {
    return this.priceStars
  }

  public get hasSubscription(): boolean {
    return this.isSubscribed
  }

  public get isLoaded(): boolean {
    return this.loaded
  }

  public async checkSubscriptionStatus(force = false): Promise<boolean> {
    if (this.inflightCheck && !force) {
      return this.inflightCheck
    }

    const run = async (): Promise<boolean> => {
      const initData = this.getInitData()
      if (!initData) {
        this.lastStatus = 'empty_init_data'
        this.isSubscribed = false
        this.loaded = true
        this.isChecking = false
        this.notify()
        return false
      }

      this.isChecking = true
      this.notify()

      try {
        const response = await fetch(STATUS_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ init_data: initData }),
          cache: 'no-store',
        })

        const text = await response.text()
        if (!response.ok) {
          this.lastStatus = `http_${response.status}:${text}`
          return this.isSubscribed
        }

        const data = JSON.parse(text) as { active?: unknown; price_stars?: unknown }
        this.isSubscribed = Boolean(data.active)
        if (typeof data.price_stars === 'number' && data.price_stars > 0) {
          this.priceStars = data.price_stars
        }
        this.lastStatus = `ok:active=${this.isSubscribed}`
        return this.isSubscribed
      } catch (err) {
        this.lastStatus = `fetch_error:${String(err)}`
        return this.isSubscribed
      } finally {
        this.loaded = true
        this.isChecking = false
        this.inflightCheck = null
        this.notify()
      }
    }

    this.inflightCheck = run()
    return this.inflightCheck
  }

  public async purchasePlan(_planId: string = 'monthly', lang: string = 'en'): Promise<boolean> {
    if (this.inflightPurchase) {
      return this.inflightPurchase
    }

    const run = async (): Promise<boolean> => {
      const tg = window.Telegram?.WebApp
      const initData = this.getInitData()

      if (!tg || !initData || typeof tg.openInvoice !== 'function') {
        this.lastStatus = !initData ? 'pay_empty_init_data' : 'pay_no_open_invoice'
        this.notify()
        return false
      }

      try {
        const response = await fetch(INVOICE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ init_data: initData, lang }),
          cache: 'no-store',
        })

        const text = await response.text()
        if (!response.ok) {
          this.lastStatus = `invoice_http_${response.status}:${text}`
          this.notify()
          return false
        }

        const data = JSON.parse(text) as { invoice_link?: string }
        if (!data.invoice_link) {
          this.lastStatus = 'invoice_missing_link'
          this.notify()
          return false
        }

        trackMiniAppEvent('sub_invoice_started', { lang, price_stars: this.priceStars })
        const invoiceStatus = await new Promise<string>((resolve) => {
          tg.openInvoice!(data.invoice_link!, (status) => resolve(status))
        })

        this.lastStatus = `invoice_status:${invoiceStatus}`
        trackMiniAppEvent(invoiceStatus === 'paid' ? 'sub_invoice_paid' : 'sub_invoice_result', { status: invoiceStatus, lang, price_stars: this.priceStars })
        if (invoiceStatus !== 'paid') {
          this.notify()
          return false
        }

        const delays = [400, 800, 1200, 1800, 2500, 3500]
        for (const delay of delays) {
          const active = await this.checkSubscriptionStatus(true)
          if (active) return true
          await new Promise((r) => setTimeout(r, delay))
        }

        return await this.checkSubscriptionStatus(true)
      } catch (err) {
        this.lastStatus = `pay_error:${String(err)}`
        this.notify()
        return false
      } finally {
        this.inflightPurchase = null
      }
    }

    this.inflightPurchase = run()
    return this.inflightPurchase
  }

  public async restorePurchases(): Promise<boolean> {
    return this.checkSubscriptionStatus(true)
  }
}

export const subscriptionService = new SubscriptionService()