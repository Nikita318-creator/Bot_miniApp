import { subscriptionService } from './subscriptionService'

const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const DAILY_LIMIT = 10

interface QuotaResponse {
  ok?: boolean
  active?: boolean
  unlimited?: boolean
  used?: number
  remaining?: number
  limit?: number
  show_paywall?: boolean
}

export interface ConsumeQuotaResult {
  allowed: boolean
  quotaExceeded: boolean
  showPaywall: boolean
  used: number
  remaining: number
  limit: number
}

class MessageLimitService {
  private cachedUsed = 0
  private cachedRemaining = DAILY_LIMIT
  private cachedLimit = DAILY_LIMIT
  private inflightSync: Promise<number> | null = null

  private getInitData(): string {
    return window.Telegram?.WebApp?.initData || ''
  }

  private hasActiveSubscription(): boolean {
    return Boolean(subscriptionService.getState().active || subscriptionService.hasSubscription)
  }

  private async postJson<T>(path: string): Promise<{ status: number; data: T | null }> {
    const initData = this.getInitData()
    if (!initData) {
      console.warn('[messageLimitService] empty initData', { path })
      return { status: 0, data: null }
    }
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ init_data: initData }),
        cache: 'no-store',
      })
      const rawText = await res.text()
      let data: T | null = null
      try {
        data = rawText ? (JSON.parse(rawText) as T) : null
      } catch {
        console.warn('[messageLimitService] non-JSON response', {
          path,
          status: res.status,
          rawText: rawText.slice(0, 200),
        })
      }
      return { status: res.status, data }
    } catch (err) {
      console.error('[messageLimitService] fetch error', {
        path,
        initDataLen: initData.length,
        error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
      })
      return { status: 0, data: null }
    }
  }

  public async syncFromServer(): Promise<number> {
    if (this.hasActiveSubscription()) {
      this.cachedRemaining = this.cachedLimit
      return this.cachedUsed
    }
    if (this.inflightSync) {
      return this.inflightSync
    }
    const run = async (): Promise<number> => {
      try {
        const { status, data } = await this.postJson<QuotaResponse>('/api/messages/quota')
        console.log('[syncFromServer]', { status, data })
        if (status === 200 && data?.ok) {
          this.cachedLimit = Number(data.limit ?? DAILY_LIMIT)
          this.cachedUsed = Number(data.used ?? 0)
          this.cachedRemaining = Number(data.remaining ?? Math.max(0, this.cachedLimit - this.cachedUsed))
          if (data.active || data.unlimited) {
            this.cachedRemaining = this.cachedLimit
          }
        }
        return this.cachedUsed
      } finally {
        this.inflightSync = null
      }
    }
    this.inflightSync = run()
    return this.inflightSync
  }

  public getTodayCount(): number {
    return this.cachedUsed
  }

  public incrementCount(): void {
    if (this.hasActiveSubscription()) return
    this.cachedUsed += 1
    this.cachedRemaining = Math.max(0, this.cachedLimit - this.cachedUsed)
  }

  public async consumeOnServer(): Promise<ConsumeQuotaResult> {
    if (this.hasActiveSubscription()) {
      return {
        allowed: true,
        quotaExceeded: false,
        showPaywall: false,
        used: this.cachedUsed,
        remaining: this.cachedLimit,
        limit: this.cachedLimit,
      }
    }

    const { status, data } = await this.postJson<QuotaResponse>('/api/messages/consume')
    console.log('[consumeOnServer]', { status, data })
    if (data && typeof data.limit === 'number') this.cachedLimit = data.limit
    if (data && typeof data.used === 'number') this.cachedUsed = data.used
    if (data && typeof data.remaining === 'number') this.cachedRemaining = data.remaining

    if (status === 200 && (data?.active || data?.unlimited)) {
      return {
        allowed: true,
        quotaExceeded: false,
        showPaywall: false,
        used: this.cachedUsed,
        remaining: this.cachedLimit,
        limit: this.cachedLimit,
      }
    }

    if (status === 200 && data?.ok) {
      return {
        allowed: true,
        quotaExceeded: false,
        showPaywall: false,
        used: this.cachedUsed,
        remaining: this.cachedRemaining,
        limit: this.cachedLimit,
      }
    }

    this.cachedRemaining = 0
    return {
      allowed: false,
      quotaExceeded: status === 409 || Boolean(data?.show_paywall),
      showPaywall: true,
      used: this.cachedUsed,
      remaining: 0,
      limit: this.cachedLimit,
    }
  }

  public isAudioMessagePrompt(message: string): boolean {
    const t = message.trim().toLowerCase().replace(/\s+/g, ' ')
    return (
      t === 'can you send voice messages' ||
      t === 'can you send text messages' ||
      t === 'можешь отправлять голосовые?' ||
      t === 'можешь писать текстом?'
    )
  }

  public shouldShowPaywall(message: string): boolean {
    if (this.hasActiveSubscription()) return false
    if (this.isAudioMessagePrompt(message)) return true
    return this.cachedRemaining <= 0 || this.cachedUsed >= this.cachedLimit
  }
}

export const messageLimitService = new MessageLimitService()
