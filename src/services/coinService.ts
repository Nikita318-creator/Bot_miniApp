import { trackMiniAppEvent } from '@/services/analytics'
const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const BALANCE_ENDPOINT = `${API_BASE}/api/coins/balance`
const INVOICE_ENDPOINT = `${API_BASE}/api/coins/invoice`
const SPEND_ENDPOINT = `${API_BASE}/api/coins/spend`

const BALANCE_CACHE_KEY = 'user_coin_balance_cache'
const DEFAULT_INITIAL_COINS = 11

export type CoinPackCoins = 20 | 100 | 1000

export interface CoinPack {
  coins: CoinPackCoins
  stars: number
  badge?: string
  imagePath: string
}

export const COIN_PACKS: readonly CoinPack[] = [
  { coins: 20, stars: 100, imagePath: '/photos/coin20.png' },
  { coins: 100, stars: 200, imagePath: '/photos/coin100.png' },
  { coins: 1000, stars: 300, badge: 'BEST', imagePath: '/photos/coin1000.png' },
]

export interface CoinState {
  balance: number
  loaded: boolean
  isChecking: boolean
  isPurchasing: boolean
  lastStatus: string
}

type Listener = (state: CoinState) => void

class CoinService {
  private balance = this.readCachedBalance()
  private loaded = false
  private isChecking = false
  private isPurchasing = false
  private lastStatus = 'idle'
  private inflightBalance: Promise<number> | null = null
  private inflightPurchase: Promise<boolean> | null = null
  private listeners: Set<Listener> = new Set()

  private readCachedBalance(): number {
    try {
      const saved = localStorage.getItem(BALANCE_CACHE_KEY)
      if (saved === null) return DEFAULT_INITIAL_COINS
      const parsed = Number.parseInt(saved, 10)
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_INITIAL_COINS
    } catch {
      return DEFAULT_INITIAL_COINS
    }
  }

  private writeCachedBalance(nextBalance: number): void {
    try {
      localStorage.setItem(BALANCE_CACHE_KEY, String(Math.max(0, Math.floor(nextBalance))))
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }

  private getInitData(): string {
    return window.Telegram?.WebApp?.initData || ''
  }

  public getState(): CoinState {
    return {
      balance: this.balance,
      loaded: this.loaded,
      isChecking: this.isChecking,
      isPurchasing: this.isPurchasing,
      lastStatus: this.lastStatus,
    }
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.getState())
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(): void {
    const snapshot = this.getState()
    this.listeners.forEach((fn) => fn(snapshot))
  }

  public getBalance(): number {
    return this.balance
  }

  public async fetchBalance(force = false): Promise<number> {
    if (this.inflightBalance && !force) {
      return this.inflightBalance
    }

    const run = async (): Promise<number> => {
      const initData = this.getInitData()
      if (!initData) {
        this.lastStatus = 'empty_init_data'
        this.loaded = true
        this.isChecking = false
        this.notify()
        return this.balance
      }

      this.isChecking = true
      this.notify()

      try {
        const res = await fetch(BALANCE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ init_data: initData }),
          cache: 'no-store',
        })

        const text = await res.text()
        if (!res.ok) {
          this.lastStatus = `balance_http_${res.status}:${text}`
          return this.balance
        }

        const data = JSON.parse(text) as { balance?: unknown }
        if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
          this.balance = Math.max(0, Math.floor(data.balance))
          this.writeCachedBalance(this.balance)
        }
        this.lastStatus = `ok:balance=${this.balance}`
        return this.balance
      } catch (err) {
        this.lastStatus = `balance_error:${String(err)}`
        return this.balance
      } finally {
        this.loaded = true
        this.isChecking = false
        this.inflightBalance = null
        this.notify()
      }
    }

    this.inflightBalance = run()
    return this.inflightBalance
  }

  public async purchasePack(coins: CoinPackCoins, lang: string = 'en'): Promise<boolean> {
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

      this.isPurchasing = true
      this.notify()

      try {
        const res = await fetch(INVOICE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ init_data: initData, pack_coins: coins, lang }),
          cache: 'no-store',
        })

        const text = await res.text()
        if (!res.ok) {
          this.lastStatus = `invoice_http_${res.status}:${text}`
          return false
        }

        const data = JSON.parse(text) as { invoice_link?: string }
        if (!data.invoice_link) {
          this.lastStatus = 'invoice_missing_link'
          return false
        }

        const status = await new Promise<string>((resolve) => {
          tg.openInvoice!(data.invoice_link!, (s) => resolve(s))
        })

        this.lastStatus = `invoice_status:${status}`
        trackMiniAppEvent(status === 'paid' ? 'coins_invoice_paid' : 'coins_invoice_result', { pack_coins: coins, status, lang })
        if (status !== 'paid') {
          return false
        }

        const beforeBalance = this.balance
        const delays = [400, 800, 1200, 1800, 2500, 3500]
        for (const delay of delays) {
          const nextBalance = await this.fetchBalance(true)
          if (nextBalance > beforeBalance) {
            return true
          }
          await new Promise((r) => setTimeout(r, delay))
        }

        await this.fetchBalance(true)
        return true
      } catch (err) {
        this.lastStatus = `pay_error:${String(err)}`
        return false
      } finally {
        this.isPurchasing = false
        this.inflightPurchase = null
        this.notify()
      }
    }

    this.inflightPurchase = run()
    return this.inflightPurchase
  }

  public async spendCoinsRemote(
    amount: number,
    meta?: { giftUrl?: string; characterId?: string }
  ): Promise<{ ok: boolean; balance: number; error?: string }> {
    const cleanAmount = Math.floor(amount)
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      return { ok: false, balance: this.balance, error: 'invalid_amount' }
    }

    const initData = this.getInitData()
    if (!initData) {
      return { ok: false, balance: this.balance, error: 'empty_init_data' }
    }

    try {
      const res = await fetch(SPEND_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          init_data: initData,
          amount: cleanAmount,
          gift_url: meta?.giftUrl,
          character_id: meta?.characterId,
        }),
        cache: 'no-store',
      })

      const text = await res.text()
      if (!res.ok) {
        this.lastStatus = `spend_http_${res.status}:${text}`
        let parsedError = `http_${res.status}`
        try {
          const errJson = JSON.parse(text) as { error?: string; balance?: number }
          if (typeof errJson.balance === 'number') {
            this.balance = Math.max(0, Math.floor(errJson.balance))
            this.writeCachedBalance(this.balance)
            this.notify()
          }
          if (errJson.error) parsedError = errJson.error
        } catch {
          // ignore non-json
        }
        return { ok: false, balance: this.balance, error: parsedError }
      }

      const data = JSON.parse(text) as { ok?: boolean; balance?: unknown }
      if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
        this.balance = Math.max(0, Math.floor(data.balance))
        this.writeCachedBalance(this.balance)
      }
      this.lastStatus = `spend_ok:balance=${this.balance}`
      trackMiniAppEvent('coins_spent', { amount, balance_after: this.balance, character_id: meta?.characterId || null, has_gift_url: Boolean(meta?.giftUrl) })
      this.notify()
      return { ok: Boolean(data.ok ?? true), balance: this.balance }
    } catch (err) {
      this.lastStatus = `spend_error:${String(err)}`
      return { ok: false, balance: this.balance, error: 'network_error' }
    }
  }
}

export const coinService = new CoinService()