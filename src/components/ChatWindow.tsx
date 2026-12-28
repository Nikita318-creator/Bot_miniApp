
import { useRef, useEffect, useState } from 'react'
import type { Message } from '@/types/chat'
import { MessageBubble } from './MessageBubble'
import { TypingIndicator } from './TypingIndicator'
import { PhotoModal } from './PhotoModal'
import { GiftModal } from '@/components/GiftModal'
import { Sidebar } from '@/components/Sidebar'
import { useSubscription } from '@/hooks/useSubscription'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface ChatWindowProps {
  messages: Message[]
  characterName: string
  characterAvatar: string
  isTyping: boolean
  hasSubscription?: boolean
  onBack: () => void
  onSendGift?: (giftUrl: string) => void
  onDeleteMessage?: (id: string) => void
  onClearHistory?: () => Promise<void> | void
  locale?: Locale
}

export function ChatWindow({
  messages,
  characterName,
  characterAvatar,
  isTyping,
  hasSubscription: hasSubscriptionProp,
  onBack,
  onSendGift,
  onDeleteMessage,
  onClearHistory,
  locale = 'en',
}: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false)
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false)
  const [isClearAlertOpen, setIsClearAlertOpen] = useState(false)
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false)
  const t = TRANSLATIONS[locale].chat
  const sub = useSubscription()
  const hasSubscription = hasSubscriptionProp ?? sub.active

  useEffect(() => {
    if (!hasSubscription) {
      setIsGiftModalOpen(false)
    }
  }, [hasSubscription])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const scrollToBottom = () => { el.scrollTop = el.scrollHeight }
    scrollToBottom()
    const rafId = requestAnimationFrame(scrollToBottom)
    const handleImageLoad = (e: Event) => { if ((e.target as HTMLElement).tagName === 'IMG') scrollToBottom() }
    const resizeObserver = new ResizeObserver(scrollToBottom)
    el.addEventListener('load', handleImageLoad, true)
    resizeObserver.observe(el)
    return () => { cancelAnimationFrame(rafId); el.removeEventListener('load', handleImageLoad, true); resizeObserver.disconnect() }
  }, [messages, isTyping])

  const handleScrollHideKeyboard = () => {
    const active = document.activeElement as HTMLElement | null
    if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
      active.blur()
    }
    ;(window as unknown as { Telegram?: { WebApp?: { hideKeyboard?: () => void } } }).Telegram?.WebApp?.hideKeyboard?.()
  }

  const handleConfirmClear = async () => {
    setIsClearAlertOpen(false)
    if (onClearHistory) await onClearHistory()
  }

  return (
    <div className="relative flex h-[100dvh] w-full flex-1 flex-col overflow-hidden bg-surface-dark">
      <div className="absolute inset-0 z-0 overflow-hidden">
        <img src={characterAvatar} alt={characterName} className="h-full w-full object-cover blur-[2px] scale-105" />
        <div className="absolute inset-0 bg-black/60" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80" />
      </div>
      <div className="relative z-10 flex h-full flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-black/30 px-3 sm:px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button type="button" onClick={onBack} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20" title={t.back}>←</button>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 overflow-hidden rounded-full ring-1 ring-white/20 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setIsAvatarModalOpen(true)}>
                <img src={characterAvatar} alt={characterName} className="h-full w-full object-cover" />
              </div>
              <div>
                <h1 className="truncate font-display text-sm sm:text-base font-semibold text-white">{characterName}</h1>
                <p className="text-xs text-white/50">{t.online}</p>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 gap-1.5 sm:gap-2">
            <HeaderButton icon="👤" label={locale === 'ru' ? 'Профиль' : 'Profile'} onClick={() => setIsProfileDrawerOpen(true)} />
            {hasSubscription && (
              <HeaderButton icon="🎁" label={t.gift} onClick={() => setIsGiftModalOpen(true)} />
            )}
            <HeaderButton icon="🗑️" label={t.clearHistory} onClick={() => setIsClearAlertOpen(true)} />
          </div>
        </header>
        <div ref={scrollRef} className="flex flex-1 flex-col gap-3 sm:gap-4 overflow-y-auto px-3 sm:px-6 py-3.5 sm:py-5">
          {messages.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="mb-4 h-24 w-24 overflow-hidden rounded-full ring-4 ring-white/20 shadow-2xl cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setIsAvatarModalOpen(true)}>
                <img src={characterAvatar} alt={characterName} className="h-full w-full object-cover" />
              </div>
              <p className="font-display text-lg font-medium text-white drop-shadow">{t.emptyTitle} {characterName}</p>
            </div>
          )}
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} characterName={characterName} characterAvatar={characterAvatar} onDelete={onDeleteMessage} locale={locale} />
          ))}
          {isTyping && <TypingIndicator characterAvatar={characterAvatar} />}
        </div>
      </div>
      {isAvatarModalOpen && <PhotoModal imageUrl={characterAvatar} onClose={() => setIsAvatarModalOpen(false)} />}
      <Sidebar
        character={{ id: characterName, name: characterName, avatar: characterAvatar } as never}
        locale={locale}
        isOpen={isProfileDrawerOpen}
        onClose={() => setIsProfileDrawerOpen(false)}
      />
      {isGiftModalOpen && hasSubscription && (
        <GiftModal onClose={() => setIsGiftModalOpen(false)} onSelectGift={(giftUrl) => onSendGift?.(giftUrl)} locale={locale} />
      )}
      {isClearAlertOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-slate-900/90 p-6 text-center shadow-2xl backdrop-blur-2xl transition-all animate-in zoom-in-95 duration-200">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-2xl border border-red-500/20 text-red-400">🗑️</div>
            <h3 className="font-display text-lg font-semibold text-white">{t.clearModalTitle}</h3>
            <p className="mt-2 text-sm text-white/60 leading-relaxed">
              {t.clearModalBodyPrefix} <span className="font-medium text-white">{characterName}</span>? {t.clearModalBodySuffix}
            </p>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setIsClearAlertOpen(false)} className="flex-1 rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-white/15 active:scale-95">
                {TRANSLATIONS[locale].common.cancel}
              </button>
              <button type="button" onClick={handleConfirmClear} className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/30 transition-all hover:bg-red-500 active:scale-95">
                {t.clearConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function HeaderButton({ icon, label, onClick }: { icon: string; label: string; onClick?: () => void }) {
  return (
    <button type="button" title={label} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sm backdrop-blur-md transition-colors hover:bg-white/20 active:scale-95">
      {icon}
    </button>
  )
}
