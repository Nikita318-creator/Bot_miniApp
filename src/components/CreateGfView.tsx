import { assetUrl } from "../utils/assetUrl";
import { TRANSLATIONS, type Locale } from '@/i18n/locale'
import { localDb } from '@/services/storage/localStorageDb'
import { useState, useEffect } from 'react'
import { CreateGfModal } from './CreateGfModal'
import { trackMiniAppEvent } from '@/services/analytics'

export interface CreatedGf {
  id: string
  name: string
  role: string
  category: 'AI Girls' | 'Anime' | 'MILF' | 'Ex'
  avatar: string
  status: 'Active' | 'Draft'
  description: string
}

interface CreateGfViewProps {
  locale?: Locale
  onSelectChat?: (characterId: string) => void
}

const CREATIVE_DESCRIPTIONS: Record<Locale, string[]> = {
  en: [
    "Hey babe, I missed you so much today... Come chat with me! ❤️",
    "I've been thinking about you all day long... What are we doing today?",
    "Your personal cutie is online and ready to keep you company~ ✨",
    "Ready to whisper sweet thoughts in your ear all night long...",
    "Can't wait to hear about your day! Tell me everything, sweetheart 💕",
    "Always here for you, no matter what. Let's make some memories!",
    "Just waiting for my favorite human... Is that you? 😘",
    "I saved a special warm smile just for you today~",
  ],
  ru: [
    "Привет, малыш, я так скучала сегодня... Заходи поболтать! ❤️",
    "Весь день думаю только о тебе... Чем займёмся?",
    "Твоя малышка уже в сети и готова скрасить вечер~ ✨",
    "Готова шептать тебе на ушко всю ночь напролёт...",
    "Не дождусь узнать, как прошёл день! Расскажи всё, родной 💕",
    "Всегда рядом, что бы ни случилось. Давай создадим воспоминания!",
    "Жду своего любимого человека... Это ты? 😘",
    "Приберегла для тебя сегодня особенную тёплую улыбку~",
  ],
}

export function CreateGfView({ onSelectChat, locale = 'en' }: CreateGfViewProps) {
  const [gfs, setGfs] = useState<CreatedGf[]>([])
  const [isModalOpen, setIsModalOpen] = useState(false)

  const tView = TRANSLATIONS[locale].createView
  const tModal = TRANSLATIONS[locale].createModal

  useEffect(() => {
    const loadCharacters = async () => {
      try {
        const dbChars = await localDb.getCharacters()
        const allowedAvatarRegex = /myGF[1-8](\.[a-z]+)?$/i
        const pool = CREATIVE_DESCRIPTIONS[locale]

        const formatted: CreatedGf[] = dbChars
          .filter((char) => allowedAvatarRegex.test(char.avatar))
          .map((char) => ({
            id: char.id,
            name: char.name,
            role: TRANSLATIONS[locale].createView.idealRole,
            category: 'AI Girls',
            avatar: char.avatar,
            status: 'Active',
            description: pool[Math.floor(Math.random() * pool.length)],
          }))

        setGfs(formatted)
      } catch (err) {
        console.error('Failed to load characters from DB:', err)
      }
    }

    loadCharacters()
  }, [locale])

  const handleCreatedNewGf = async (newGf: CreatedGf) => {
    trackMiniAppEvent('gf_created', { character_id: newGf.id, character_name: newGf.name, category: newGf.category, avatar: newGf.avatar, status: newGf.status });
    try {
      await localDb.addCharacter({
        id: newGf.id,
        name: newGf.name,
        avatar: newGf.avatar,
        mood: newGf.description,
      })

      await localDb.saveMessage({
        id: `msg_init_${Date.now()}`,
        role: 'assistant',
        content: tView.initialMessage.replace('{name}', newGf.name),
        timestamp: Date.now(),
        characterId: newGf.id,
      })

      const updatedNewGf: CreatedGf = {
        ...newGf,
        role: tView.idealRole,
      }

      setGfs((prev) => [updatedNewGf, ...prev])

      if (onSelectChat) {
        onSelectChat(newGf.id)
      }
    } catch (err) {
      console.error('Failed to save character:', err)
    }
  }

  return (
    <div className="flex flex-1 flex-col p-6 overflow-y-auto bg-surface-dark/50 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">
            {locale === 'ru' ? 'Создай свою идеальную GF' : 'Create Your Ideal GF'}
          </h1>
          <p className="text-sm text-white/60">{tView.subtitle}</p>
        </div>
        {gfs.length > 0 && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-purple-500/20 transition-all hover:scale-105 active:scale-95"
          >
            {locale === 'ru' ? '+ Создать новую' : '+ Create New'}
          </button>
        )}
      </div>

      {gfs.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center p-8 border border-dashed border-white/10 rounded-2xl bg-neutral-900/30 my-auto min-h-[360px]">
          <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-pink-500/20 to-purple-600/20 flex items-center justify-center mb-4 ring-1 ring-pink-500/30">
            <span className="text-2xl">✨</span>
          </div>
          <h2 className="text-xl font-bold text-white mb-2 font-display">{tView.emptyTitle}</h2>
          <p className="text-sm text-white/40 max-w-md mb-6">{tView.emptyBody}</p>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-500/25 transition-all hover:scale-105 active:scale-95"
          >
            {locale === 'ru' ? '+ Создать новую девушку' : '+ Create New Girlfriend'}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {gfs.map((gf) => (
            <div
              key={gf.id}
              onClick={() => onSelectChat?.(gf.id)}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-neutral-900/60 p-4 backdrop-blur-md cursor-pointer transition-all hover:border-pink-500/40 hover:bg-neutral-900/80 hover:shadow-lg hover:shadow-pink-500/5 group"
            >
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-white/10 bg-neutral-800 transition-transform duration-300 group-hover:scale-105">
                    <img
                      src={gf.avatar}
                      alt={gf.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = assetUrl('/avatars/1.jpg')
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-white truncate group-hover:text-pink-400 transition-colors">
                        {gf.name}
                      </h3>
                      <span className="text-[10px] uppercase font-bold text-white/30 px-2 py-0.5 rounded bg-white/5">
                        {tModal.categoryGirls}
                      </span>
                    </div>
                    <p className="text-xs text-pink-400 font-medium truncate">{gf.role}</p>
                  </div>
                </div>

                <p className="text-xs text-white/50 line-clamp-2 mb-4">
                  {gf.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {tView.online}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (onSelectChat) onSelectChat(gf.id)
                  }}
                  className="text-xs font-medium text-white/40 hover:text-white transition"
                >
                  {tView.openChat}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateGfModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreatedNewGf}
        locale={locale}
      />
    </div>
  )
}
