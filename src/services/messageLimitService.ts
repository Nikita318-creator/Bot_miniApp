import { subscriptionService } from './subscriptionService'

const API_BASE = 'https://mia-tg-bot-service-4fxqmtu2wq-uc.a.run.app'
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

  private getInitData(): string {
    return window.Telegram?.WebApp?.initData || ''
  }

  private hasActiveSubscription(): boolean {
    return Boolean(subscriptionService.getState().active || subscriptionService.hasSubscription)
  }

  private async postJson<T>(path: string): Promise<{ status: number; data: T | null }> {
    const initData = this.getInitData()
    if (!initData) return { status: 0, data: null }
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ init_data: initData }),
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => null)) as T | null
      return { status: res.status, data }
    } catch {
      return { status: 0, data: null }
    }
  }

  public async syncFromServer(): Promise<number> {
    if (this.hasActiveSubscription()) {
      this.cachedRemaining = this.cachedLimit
      return this.cachedUsed
    }
    const { status, data } = await this.postJson<QuotaResponse>('/api/messages/quota')
    if (status === 200 && data?.ok) {
      this.cachedLimit = Number(data.limit ?? DAILY_LIMIT)
      this.cachedUsed = Number(data.used ?? 0)
      this.cachedRemaining = Number(data.remaining ?? Math.max(0, this.cachedLimit - this.cachedUsed))
    }
    return this.cachedUsed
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
    if (data && typeof data.limit === 'number') this.cachedLimit = data.limit
    if (data && typeof data.used === 'number') this.cachedUsed = data.used
    if (data && typeof data.remaining === 'number') this.cachedRemaining = data.remaining

    if (data?.active || data?.unlimited) {
      return {
        allowed: true,
        quotaExceeded: false,
        showPaywall: false,
        used: this.cachedUsed,
        remaining: this.cachedLimit,
        limit: this.cachedLimit,
      }
    }

    if (status === 409 || data?.show_paywall) {
      this.cachedRemaining = 0
      return {
        allowed: false,
        quotaExceeded: true,
        showPaywall: true,
        used: this.cachedUsed,
        remaining: 0,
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

    return {
      allowed: true,
      quotaExceeded: false,
      showPaywall: false,
      used: this.cachedUsed,
      remaining: this.cachedRemaining,
      limit: this.cachedLimit,
    }
  }

  public isAudioMessagePrompt(message: string): boolean {
    return message.trim().toLowerCase() === 'can you send voice messages'
  }

  public shouldShowPaywall(message: string): boolean {
    if (this.hasActiveSubscription()) return false
    if (this.isAudioMessagePrompt(message)) return true
    return this.cachedRemaining <= 0 || this.cachedUsed >= this.cachedLimit
  }
}

export const messageLimitService = new MessageLimitService()
