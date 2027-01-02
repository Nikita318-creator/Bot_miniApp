const AMPLITUDE_API_KEY = '93cd35551aaf5dced69e545e567ffbac'
const AMPLITUDE_URL = 'https://api2.amplitude.com/2/httpapi'
const SOURCE_TAG = 'tg_mini_app'
const ANON_STORAGE_KEY = 'amp_anon_device_id_v1'

export interface TrackProps {
  [key: string]: string | number | boolean | null | undefined
}

function getOrCreateAnonId(): string {
  try {
    const existing = localStorage.getItem(ANON_STORAGE_KEY)
    if (existing) return existing
    const created = `anon_${crypto.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`}`
    localStorage.setItem(ANON_STORAGE_KEY, created)
    return created
  } catch {
    return `anon_${Date.now()}`
  }
}

export function getTelegramUserId(): string | null {
  const id = window.Telegram?.WebApp?.initDataUnsafe?.user?.id
  return id != null ? String(id) : null
}

export function getAmplitudeUserId(): string {
  return getTelegramUserId() || getOrCreateAnonId()
}

export function trackMiniAppEvent(
  eventType: string,
  props: TrackProps = {},
  userProps?: TrackProps,
  insertId?: string
): void {
  if (!AMPLITUDE_API_KEY) return

  const tgUserId = getTelegramUserId()
  const userId = tgUserId || getOrCreateAnonId()

  const eventProperties: Record<string, unknown> = {
    source: SOURCE_TAG,
    platform: 'telegram_mini_app',
    tg_user_id: tgUserId,
    ...props,
  }

  const event: Record<string, unknown> = {
    user_id: userId,
    event_type: eventType.startsWith('[mini_app] ') ? eventType : `[mini_app] ${eventType}`,
    time: Date.now(),
    event_properties: eventProperties,
  }

  if (userProps) {
    event.user_properties = {
      source_last: SOURCE_TAG,
      ...userProps,
    }
  }
  if (insertId) {
    event.insert_id = insertId
  }

  const body = JSON.stringify({
    api_key: AMPLITUDE_API_KEY,
    events: [event],
  })

  try {
    fetch(AMPLITUDE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch((err) => {
      if (import.meta.env.DEV) console.warn('[AMP FETCH ERR]', err)
    })
  } catch (err) {
    if (import.meta.env.DEV) console.warn('[AMP ERR]', err)
  }
}
