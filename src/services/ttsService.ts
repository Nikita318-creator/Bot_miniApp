const API_BASE = 'https://mia-tg-bot-service-138319918962.us-central1.run.app'
const TTS_ENDPOINT = `${API_BASE}/api/tts`

export interface VoiceConfig {
  langTag: string
  voiceName: string
  pitch?: number
}

export function getVoiceConfig(lang: string = 'en-US'): VoiceConfig {
  if (lang.startsWith('ru')) {
    return {
      langTag: 'ru-RU',
      voiceName: 'ru-RU-Wavenet-A',
      pitch: 2.2,
    }
  }
  return {
    langTag: 'en-US',
    voiceName: 'en-US-Journey-F',
    pitch: 1.0,
  }
}

class TTSService {
  private currentAudio: HTMLAudioElement | null = null
  private currentAudioUrl: string | null = null
  private activeMessageId: string | null = null
  private listeners: Set<() => void> = new Set()
  private cache = new Map<string, string>()

  public subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify() {
    this.listeners.forEach((listener) => listener())
  }

  public getActiveMessageId(): string | null {
    return this.activeMessageId
  }

  public isPlaying(messageId: string): boolean {
    return (
      this.activeMessageId === messageId &&
      !!this.currentAudio &&
      !this.currentAudio.paused &&
      !this.currentAudio.ended
    )
  }

  public async synthesizeSpeech(text: string, lang: string = 'en-US'): Promise<string> {
    const cleanText = text.replace(/~/g, '').trim()
    if (!cleanText) {
      throw new Error('Empty TTS text')
    }

    const cacheKey = `${lang}::${cleanText}`
    const cached = this.cache.get(cacheKey)
    if (cached) {
      return cached
    }

    const response = await fetch(TTS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, lang }),
    })

    if (!response.ok) {
      const errorData = await response.text()
      throw new Error(`TTS API Error (${response.status}): ${errorData}`)
    }

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    this.cache.set(cacheKey, url)
    return url
  }

  public togglePlay(messageId: string, audioUrl: string) {
    if (this.activeMessageId === messageId && this.currentAudio) {
      if (this.currentAudio.paused) {
        this.currentAudio.play().catch((err) => {
          console.error(err)
          this.activeMessageId = null
          this.notify()
        })
      } else {
        this.currentAudio.pause()
      }
      this.notify()
      return
    }

    this.stop()

    const audio = new Audio(audioUrl)
    this.currentAudio = audio
    this.currentAudioUrl = audioUrl
    this.activeMessageId = messageId

    audio.onplay = () => this.notify()
    audio.onpause = () => this.notify()
    audio.onended = () => {
      this.activeMessageId = null
      this.notify()
    }
    audio.onerror = () => {
      this.activeMessageId = null
      this.notify()
    }

    audio.play().catch((err) => {
      console.error(err)
      this.activeMessageId = null
      this.notify()
    })
    this.notify()
  }

  public stop() {
    if (this.currentAudio) {
      this.currentAudio.pause()
      this.currentAudio.currentTime = 0
      this.currentAudio = null
    }
    this.activeMessageId = null
    this.notify()
  }
}

export const ttsService = new TTSService()