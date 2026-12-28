import { subscriptionService } from './subscriptionService'

const DAILY_LIMIT = 10
const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'

interface QuotaResponse {
  ok?: boolean
  active?: boolean
  unlimited?: boolean
  used?: number
  remaining?: number
  limit?: number
}

class MessageLimitService {
  private cachedUsed = 0
  private cachedRemaining = DAILY_LIMIT
  private cachedLimit = DAILY_LIMIT

  private getInitData(): string {
    return window.Telegram?.WebApp?.initData || ''
  }

  private async postJson<T>(path: string): Promise<{ status: number; data: T | null }> {
    const initData = this.getInitData()
    if (!initData) return { status: 0, data: null }
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ init_data: initData }),
      })
      const data = (await res.json().catch(() => null)) as T | null
      return { status: res.status, data }
    } catch {
      return { status: 0, data: null }
    }
  }

  public async syncFromServer(): Promise<number> {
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

  public async consumeOnServer(): Promise<{ allowed: boolean; quotaExceeded: boolean }> {
    if (subscriptionService.getState().active || subscriptionService.hasSubscription) {
      return { allowed: true, quotaExceeded: false }
    }
    const { status, data } = await this.postJson<QuotaResponse>('/api/messages/consume')
    if (data && typeof data.used === 'number') this.cachedUsed = data.used
    if (data && typeof data.remaining === 'number') this.cachedRemaining = data.remaining
    if (data && typeof data.limit === 'number') this.cachedLimit = data.limit

    if (status === 200 && data?.ok) return { allowed: true, quotaExceeded: false }
    if (status === 409) return { allowed: false, quotaExceeded: true }
    return { allowed: true, quotaExceeded: false }
  }

  public isAudioMessagePrompt(message: string): boolean {
    return message.trim().toLowerCase() === 'can you send voice messages'
  }

  public shouldShowPaywall(message: string): boolean {
    if (subscriptionService.getState().active || subscriptionService.hasSubscription) return false
    if (this.isAudioMessagePrompt(message)) return true
    return this.cachedRemaining <= 0 || this.cachedUsed >= this.cachedLimit
  }
}

export const messageLimitService = new MessageLimitService()
