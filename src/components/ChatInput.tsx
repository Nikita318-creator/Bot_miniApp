import { useState, useRef, useEffect, type KeyboardEvent } from 'react'
import { messageLimitService } from '@/services/messageLimitService'
import { useSubscription } from '@/hooks/useSubscription'
import { subscriptionService } from '@/services/subscriptionService'
import { BasePaywallModal } from './BasePaywallModal'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface ChatInputProps {
  onSend: (message: string) => void
  disabled?: boolean
  isAudioMode?: boolean
  avatar?: string
  locale?: Locale
}

export function ChatInput({ onSend, disabled, isAudioMode = false, avatar, locale = 'en' }: ChatInputProps) {
  const [value, setValue] = useState('')
  const [isPaywallOpen, setIsPaywallOpen] = useState(false)
  const [paywallOnSuccess, setPaywallOnSuccess] = useState<(() => void) | undefined>(undefined)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const t = TRANSLATIONS[locale].chat
  const sub = useSubscription()

  const isVideoHidden = () => {
    if (!avatar) return false
    const match = (avatar.split('/').pop()?.toLowerCase() || '').match(/^(\d+)\.jpg$/)
    if (!match) return false
    const num = parseInt(match[1], 10)
    return num >= 21 && num <= 26
  }

  const promptSuggestions = [
    t.suggestions.photo,
    ...(!isVideoHidden() ? [t.suggestions.video] : []),
    isAudioMode ? t.suggestions.toText : t.suggestions.toVoice,
  ]

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [value])

  useEffect(() => {
    const handleOpenPaywall = (event: Event) => {
      const customEvent = event as CustomEvent<{ onSuccessPurchase?: () => void }>
      setPaywallOnSuccess(() => customEvent.detail?.onSuccessPurchase)
      setIsPaywallOpen(true)
    }
    window.addEventListener('open-paywall', handleOpenPaywall)
    return () => window.removeEventListener('open-paywall', handleOpenPaywall)
  }, [])

  const processAndSend = (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || disabled) return
    if (messageLimitService.isAudioMessagePrompt(trimmed)) {
      if (!sub.loaded) {
        void subscriptionService.checkSubscriptionStatus().then((active) => {
          if (!active) {
            setIsPaywallOpen(true)
          } else {
            onSend(trimmed)
            setValue('')
            requestAnimationFrame(() => textareaRef.current?.focus())
          }
        })
        return
      }
      if (!sub.active) {
        setIsPaywallOpen(true)
        return
      }
    }
    onSend(trimmed)
    setValue('')
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      processAndSend(value)
    }
  }

  return (
    <>
      <div className="border-t border-white/[0.06] bg-surface-raised/70 px-3 py-2.5 sm:p-4 backdrop-blur-xl" onClick={() => textareaRef.current?.focus()}>
        <div className="mb-2 flex gap-2 overflow-x-auto flex-nowrap sm:flex-wrap no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {promptSuggestions.map((suggestion) => (
            <button key={suggestion} type="button" onClick={(e) => { e.stopPropagation(); processAndSend(suggestion) }} disabled={disabled}
              className="shrink-0 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-sm font-medium text-white/90 backdrop-blur-md transition-all hover:bg-white/15 hover:text-white active:scale-95 disabled:opacity-30">
              {suggestion}
            </button>
          ))}
        </div>
        <div className="glass flex items-end gap-2 sm:gap-3 rounded-2xl p-1.5 sm:p-2">
          <textarea ref={textareaRef} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={handleKeyDown}
            placeholder={t.placeholder} rows={1}
            className="max-h-[110px] min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[16px] text-white placeholder-white/30 outline-none" />
          <button type="button" onClick={() => processAndSend(value)} disabled={!value.trim() || disabled}
            className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-glow to-purple-600 text-white transition-all hover:scale-105 hover:shadow-lg hover:shadow-accent/25 disabled:scale-100 disabled:opacity-30 disabled:shadow-none"
            aria-label={t.send}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
            </svg>
          </button>
        </div>
      </div>
      <BasePaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} onSuccessPurchase={paywallOnSuccess} locale={locale} />
    </>
  )
}
