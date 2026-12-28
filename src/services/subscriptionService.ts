const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const STATUS_ENDPOINT = `${API_BASE}/api/subscription/status`
const INVOICE_ENDPOINT = `${API_BASE}/api/subscription/invoice`

export interface SubscriptionPlan {
  id: 'monthly'
  title: string
  priceStars: number
}

export type SubscriptionDebugState = {
  initDataLen: number
  userId: number | null
  hasOpenInvoice: boolean
  lastStatus: string
}

class SubscriptionService {
  private isSubscribed: boolean = false
  private priceStars: number = 500
  private loaded: boolean = false
  private lastStatus: string = 'idle'
  private listeners: Set<(active: boolean) => void> = new Set()

  public subscribe(listener: (active: boolean) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn(this.isSubscribed))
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

  public async checkSubscriptionStatus(): Promise<boolean> {
    const initData = this.getInitData()
    if (!initData) {
      this.lastStatus = 'empty_init_data'
      this.isSubscribed = false
      this.loaded = true
      this.notify()
      return false
    }

    try {
      const response = await fetch(STATUS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ init_data: initData }),
      })

      const text = await response.text()
      if (!response.ok) {
        this.lastStatus = `http_${response.status}:${text}`
        this.loaded = true
        this.notify()
        return this.isSubscribed
      }

      const data = JSON.parse(text)
      this.isSubscribed = Boolean(data.active)
      if (typeof data.price_stars === 'number' && data.price_stars > 0) {
        this.priceStars = data.price_stars
      }
      this.lastStatus = `ok:active=${this.isSubscribed}`
      this.loaded = true
      this.notify()
      return this.isSubscribed
    } catch (err) {
      this.lastStatus = `fetch_error:${String(err)}`
      this.loaded = true
      this.notify()
      return this.isSubscribed
    }
  }

  public async purchasePlan(_planId: string = 'monthly', lang: string = 'en'): Promise<boolean> {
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
      })

      const text = await response.text()
      if (!response.ok) {
        this.lastStatus = `invoice_http_${response.status}:${text}`
        this.notify()
        return false
      }

      const data = JSON.parse(text)
      const invoiceLink: string | undefined = data.invoice_link
      if (!invoiceLink) {
        this.lastStatus = 'invoice_missing_link'
        this.notify()
        return false
      }

      return await new Promise<boolean>((resolve) => {
        tg.openInvoice(invoiceLink, async (status) => {
          this.lastStatus = `invoice_status:${status}`
          if (status === 'paid') {
            for (let i = 0; i < 6; i++) {
              const active = await this.checkSubscriptionStatus()
              if (active) {
                resolve(true)
                return
              }
              await new Promise((r) => setTimeout(r, 1000))
            }
            this.isSubscribed = true
            this.notify()
            resolve(true)
            return
          }
          this.notify()
          resolve(false)
        })
      })
    } catch (err) {
      this.lastStatus = `pay_error:${String(err)}`
      this.notify()
      return false
    }
  }

  public async restorePurchases(): Promise<boolean> {
    return this.checkSubscriptionStatus()
  }
}

export const subscriptionService = new SubscriptionService()