declare global {
  interface MessageRecord {
    id: string
    role: 'user' | 'assistant'
    content: string
    timestamp: number
    characterId?: string
  }

  interface CharacterRecord {
    id: string
    name: string
    avatar: string
    mood?: string
  }

  interface TelegramWebApp {
    initData: string
    initDataUnsafe?: {
      user?: {
        id: number
        first_name?: string
        last_name?: string
        username?: string
        language_code?: string
      }
    }
    ready: () => void
    expand: () => void
    openInvoice: (url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void
  }

  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp
    }
  }
}

export {}
