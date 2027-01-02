
import { assetUrl } from "./utils/assetUrl";
import { localDb } from '@/services/storage/localStorageDb'
import { useState, useEffect, useCallback } from 'react'
import { ChatList } from '@/components/ChatList'
import { ChatWindow } from '@/components/ChatWindow'
import { ChatInput } from '@/components/ChatInput'
import { TabBar, TabType } from '@/components/TabBar'
import { CreateGfView } from '@/components/CreateGfView'
import { ReelsView, ReelItem } from '@/components/ReelsView'
import { GamesView } from '@/components/GamesView'
import { useChat } from '@/hooks/useChat'
import { useSubscription } from '@/hooks/useSubscription'
import { ttsService } from '@/services/ttsService'
import { subscriptionService } from '@/services/subscriptionService'
import { coinService } from '@/services/coinService'
import { trackMiniAppEvent } from '@/services/analytics'
import { feedPool, friendsPool } from '@/components/feedVM'
import type { CharacterRecord, MessageRecord, Character } from '@/types/chat'
import { detectInitialLocale, saveLocale, type Locale } from '@/i18n/locale'

export function App() {
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale())
  const toggleLocale = () =>
    setLocale((prev) => {
      const next: Locale = prev === 'ru' ? 'en' : 'ru'
      saveLocale(next)
      return next
    })

  const { active: hasSubscription } = useSubscription()

  const [activeTab, setActiveTab] = useState<TabType>('chats')
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null)
  const [characters, setCharacters] = useState<CharacterRecord[]>([])
  const [summaries, setSummaries] = useState<
    Array<{ character: CharacterRecord; lastMessage?: MessageRecord }>
  >([])

  const [reelsSubTab, setReelsSubTab] = useState<'friends' | 'feed'>('friends')
  const [reels, setReels] = useState<ReelItem[]>([])
  const [viewportHeightPx, setViewportHeightPx] = useState<number | null>(null)

  const activeCharRecord = characters.find((c) => c.id === selectedCharId)

  useEffect(() => {
    if (!selectedCharId || !activeCharRecord) return;
    trackMiniAppEvent('chat_opened', {
      character_id: activeCharRecord.id,
      character_name: activeCharRecord.name,
      has_subscription: hasSubscription,
    });
  }, [selectedCharId, activeCharRecord?.id, activeCharRecord?.name, hasSubscription])

  const {
    messages,
    isTyping,
    isReady,
    isAudioMode,
    sendMessage,
    sendImageMessage,
    deleteMessage,
    clearHistory,
  } = useChat(selectedCharId, activeCharRecord?.avatar, locale)

  useEffect(() => {
    window.Telegram?.WebApp?.ready?.()
    const tg = window.Telegram?.WebApp as {
      expand?: () => void
      viewportHeight?: number
      onEvent?: (e: string, cb: () => void) => void
      offEvent?: (e: string, cb: () => void) => void
    } | undefined
    tg?.expand?.()
    trackMiniAppEvent('mini_app_opened', { locale, has_subscription: hasSubscription })

    const syncViewport = () => {
      const vv = window.visualViewport
      const nextH = vv ? Math.round(vv.height) : tg?.viewportHeight ? Math.round(tg.viewportHeight) : window.innerHeight
      setViewportHeightPx(nextH)
    }
    syncViewport()
    window.visualViewport?.addEventListener("resize", syncViewport)
    window.visualViewport?.addEventListener("scroll", syncViewport)
    window.addEventListener("resize", syncViewport)
    tg?.onEvent?.("viewportChanged", syncViewport)
    ;(window.Telegram?.WebApp as { disableVerticalSwipes?: () => void } | undefined)?.disableVerticalSwipes?.()
    subscriptionService.checkSubscriptionStatus()
    coinService.fetchBalance()

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        subscriptionService.checkSubscriptionStatus(true)
        coinService.fetchBalance(true)
      }
    }

    document.addEventListener('visibilitychange', handleResume)
    window.addEventListener('focus', handleResume)

    return () => {
      const tg = window.Telegram?.WebApp as {
        offEvent?: (e: string, cb: () => void) => void
      } | undefined
      document.removeEventListener('visibilitychange', handleResume)
      window.removeEventListener('focus', handleResume)
      window.visualViewport?.removeEventListener("resize", syncViewport)
      window.visualViewport?.removeEventListener("scroll", syncViewport)
      window.removeEventListener("resize", syncViewport)
      tg?.offEvent?.("viewportChanged", syncViewport)
    }
  }, [])

  const loadSummariesAndReels = useCallback(async () => {
    const targetPool = reelsSubTab === 'friends' ? friendsPool : feedPool

    const youtubeReels: ReelItem[] = targetPool.map((url, idx) => ({
      id: `${reelsSubTab}-reel-${idx}`,
      url,
      authorName:
        reelsSubTab === 'friends'
          ? `Friend #${(idx % 5) + 1}`
          : `Girlfriend #${(idx % 5) + 1}`,
      authorAvatar: assetUrl(`/photos/pic${(idx % 10) + 1}.jpg`),
      likesCount: Math.floor(Math.random() * 800) + 100,
    }))
    setReels(youtubeReels)

    const chars = await localDb.getCharacters()
    setCharacters(chars)

    const list = await Promise.all(
      chars.map(async (char: CharacterRecord) => {
        const lastMsg = await localDb.getLastMessage(char.id)
        return { character: char, lastMessage: lastMsg }
      })
    )

    list.sort((a, b) => {
      const timeA = a.lastMessage ? new Date(a.lastMessage.timestamp).getTime() : 0
      const timeB = b.lastMessage ? new Date(b.lastMessage.timestamp).getTime() : 0
      return timeB - timeA
    })

    setSummaries(list)
  }, [reelsSubTab])

  useEffect(() => {
    loadSummariesAndReels()
  }, [loadSummariesAndReels, selectedCharId])

  const activeCharacter: Character | null = activeCharRecord
    ? {
        id: activeCharRecord.id,
        name: activeCharRecord.name,
        avatar: activeCharRecord.avatar || '',
        mood: activeCharRecord.mood || '',
        status: 'online',
      }
    : null

  return (
    <div style={viewportHeightPx ? { height: `${viewportHeightPx}px` } : undefined} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-black text-white">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-accent-glow/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-purple-600/10 blur-3xl" />
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        {selectedCharId ? (
          <>
            <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              <ChatWindow
                messages={messages}
                characterName={activeCharacter?.name || ''}
                characterAvatar={activeCharacter?.avatar || ''}
                isTyping={isTyping}
                hasSubscription={hasSubscription}
                onSendGift={sendImageMessage}
                onDeleteMessage={deleteMessage}
                onClearHistory={async () => {
                  await clearHistory()
                  await loadSummariesAndReels()
                }}
                onBack={() => {
                  ttsService.stop()
                  setSelectedCharId(null)
                  loadSummariesAndReels()
                }}
                locale={locale}
              />
              <ChatInput
                onSend={sendMessage}
                disabled={isTyping || !isReady}
                isAudioMode={isAudioMode}
                avatar={activeCharacter?.avatar}
                locale={locale}
              />
            </main>
          </>
        ) : (
          <>
            {activeTab === 'chats' && (
              <ChatList
                chats={summaries}
                onSelectChat={(id) => setSelectedCharId(id)}
                locale={locale}
                onToggleLocale={toggleLocale}
              />
            )}
            {activeTab === 'create' && (
              <CreateGfView
                onSelectChat={(id) => {
                  setSelectedCharId(id)
                }}
                locale={locale}
              />
            )}
            {activeTab === 'reels' && (
              <div className="relative h-full w-full flex-1">
                <div className="absolute top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-full border border-white/10 bg-black/50 px-5 py-2 shadow-lg backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => { setReelsSubTab('friends'); trackMiniAppEvent('reels_tab_changed', { sub_tab: 'friends' }); }}
                    className={`relative text-sm font-bold transition-all ${
                      reelsSubTab === 'friends'
                        ? 'border-b-2 border-white pb-0.5 text-white'
                        : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    {locale === 'ru' ? 'Друзья' : 'Friends'}
                  </button>
                  <span className="text-white/20">|</span>
                  <button
                    type="button"
                    onClick={() => { setReelsSubTab('feed'); trackMiniAppEvent('reels_tab_changed', { sub_tab: 'feed' }); }}
                    className={`relative text-sm font-bold transition-all ${
                      reelsSubTab === 'feed'
                        ? 'border-b-2 border-white pb-0.5 text-white'
                        : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    {locale === 'ru' ? 'Лента' : 'Feed'}
                  </button>
                </div>
                <ReelsView reels={reels} locale={locale} />
              </div>
            )}
            {activeTab === 'games' && <GamesView locale={locale} />}
          </>
        )}
      </div>

      {!selectedCharId && (
        <TabBar activeTab={activeTab} onTabChange={(tab) => { setActiveTab(tab); trackMiniAppEvent('screen_viewed', { screen: tab, locale }); }} locale={locale} />
      )}
    </div>
  )
}

export default App