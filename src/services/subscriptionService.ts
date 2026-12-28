const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const STATUS_ENDPOINT = `${API_BASE}/api/subscription/status`
const INVOICE_ENDPOINT = `${API_BASE}/api/subscription/invoice`

export interface SubscriptionPlan {
  id: 'monthly'
  title: string
  priceStars: number
}

class SubscriptionService {
  private isSubscribed: boolean = false
  private priceStars: number = 500
  private loaded: boolean = false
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

      if (!response.ok) {
        console.error(`[SubscriptionService] status error: ${response.status}`)
        return this.isSubscribed
      }

      const data = await response.json()
      this.isSubscribed = Boolean(data.active)
      if (typeof data.price_stars === 'number' && data.price_stars > 0) {
        this.priceStars = data.price_stars
      }
      this.loaded = true
      this.notify()
      return this.isSubscribed
    } catch (err) {
      console.error('[SubscriptionService] status fetch failed:', err)
      return this.isSubscribed
    }
  }

  public async purchasePlan(_planId: string = 'monthly', lang: string = 'en'): Promise<boolean> {
    const tg = window.Telegram?.WebApp
    const initData = this.getInitData()

    if (!tg || !initData || typeof tg.openInvoice !== 'function') {
      console.error('[SubscriptionService] Telegram WebApp openInvoice unavailable')
      return false
    }

    try {
      const response = await fetch(INVOICE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ init_data: initData, lang }),
      })

      if (!response.ok) {
        console.error(`[SubscriptionService] invoice error: ${response.status}`)
        return false
      }

      const data = await response.json()
      const invoiceLink: string | undefined = data.invoice_link
      if (!invoiceLink) {
        console.error('[SubscriptionService] missing invoice_link in response')
        return false
      }

      return await new Promise<boolean>((resolve) => {
        tg.openInvoice(invoiceLink, async (status) => {
          if (status === 'paid') {
            // Ждём пока Telegram доставит successful_payment в /webhook и обновит Firestore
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
          resolve(false)
        })
      })
    } catch (err) {
      console.error('[SubscriptionService] purchasePlan failed:', err)
      return false
    }
  }

  public async restorePurchases(): Promise<boolean> {
    return this.checkSubscriptionStatus()
  }
}

export const subscriptionService = new SubscriptionService()