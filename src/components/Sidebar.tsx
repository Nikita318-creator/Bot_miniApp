import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { Character } from '@/types/chat'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface SidebarProps {
  character: Character
  locale?: Locale
  isOpen?: boolean
  onClose?: () => void
}

interface GirlProfile {
  age: number
  location: string
  bio: string
}

const LOCATIONS_EN = [
  'Tokyo, Japan', 'Paris, France', 'New York, USA', 'London, UK',
  'Seoul, South Korea', 'Berlin, Germany', 'Los Angeles, USA', 'Milan, Italy',
  'Sydney, Australia', 'Toronto, Canada', 'Kyoto, Japan', 'Barcelona, Spain',
  'Amsterdam, Netherlands', 'Stockholm, Sweden', 'Vienna, Austria',
]

const LOCATIONS_RU = [
  'Токио, Япония', 'Париж, Франция', 'Нью-Йорк, США', 'Лондон, Великобритания',
  'Сеул, Южная Корея', 'Берлин, Германия', 'Лос-Анджелес, США', 'Милан, Италия',
  'Сидней, Австралия', 'Торонто, Канада', 'Киото, Япония', 'Барселона, Испания',
  'Амстердам, Нидерланды', 'Стокгольм, Швеция', 'Вена, Австрия',
]

const BIOS_EN = [
  'Passionate about art, night walks in the city, and quiet coffee shops.',
  'Digital creator & fashion enthusiast. Always looking for new inspiration.',
  'Gamer at heart, loves anime, rainy days, and cozy late-night conversations.',
  'Fitness junkie, travel lover, and amateur photographer capturing everyday moments.',
  'Music lover, bookworm, and big fan of late-night heart-to-heart talks.',
  'Coffee addict, dream chaser, and lover of aesthetic aesthetics.',
  'Exploring the world one city at a time. Tell me your favorite story!',
  'Introvert with a big imagination. Let’s create unforgettable memories together.',
]

const BIOS_RU = [
  'Обожаю искусство, ночные прогулки по городу и тихие кофейни.',
  'Цифровой креатор и фанат моды. Всегда в поиске нового вдохновения.',
  'В душе геймер: люблю аниме, дождливые дни и уютные ночные разговоры.',
  'Заряд на тренировках, любовь к поездкам и кадры из обычных моментов.',
  'Меломан, книголюб и фанат долгих разговоров по душам.',
  'Кофеман, мечтатель и ценитель красивой эстетики.',
  'Открываю города один за другим. Расскажи свою любимую историю!',
  'Интроверт с богатым воображением. Давай создадим незабываемые воспоминания.',
]

function getAvatarNumber(avatarPath?: string): number {
  if (!avatarPath) return 0
  const num = parseInt(avatarPath.split('/').pop() || '', 10)
  return isNaN(num) ? 0 : num
}

function getHash(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0
  return Math.abs(hash)
}

function getProfileForAvatar(avatarPath: string | undefined, locale: Locale): GirlProfile {
  const avatarNum = getAvatarNumber(avatarPath)
  const milfAges: Record<number, number> = { 21: 47, 22: 58, 23: 65, 24: 72, 25: 41 }
  const key = (avatarPath?.split('/').pop() || 'default').split('.')[0] || 'default'
  const hash = getHash(key)
  const locations = locale === 'ru' ? LOCATIONS_RU : LOCATIONS_EN
  const bios = locale === 'ru' ? BIOS_RU : BIOS_EN
  return {
    age: milfAges[avatarNum] ?? (19 + (hash % 8)),
    location: locations[hash % locations.length],
    bio: bios[(hash >> 2) % bios.length],
  }
}

export function Sidebar({ character, locale = 'en', isOpen = true, onClose }: SidebarProps) {
  const profile = getProfileForAvatar(character.avatar, locale)
  const t = TRANSLATIONS[locale].sidebar

  useEffect(() => {
    if (!isOpen || !onClose) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const content = (
    <aside className="flex h-full w-full flex-col border-r border-white/10 bg-[#121318]/95 p-5 sm:p-6 backdrop-blur-xl select-none overflow-y-auto">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-white/40">
          {locale === 'ru' ? 'Профиль' : 'Profile'}
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'ru' ? 'Закрыть профиль' : 'Close profile'}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-sm text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-3 h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full ring-2 ring-accent/40 shadow-lg shadow-black/50">
          <img src={character.avatar} alt={character.name} className="h-full w-full object-cover" />
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">{character.name}</h2>
        <span className="mt-1.5 inline-flex items-center rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent border border-accent/20">
          {profile.age} {t.yearsOld}
        </span>
      </div>
      <div className="my-5 h-px w-full bg-white/[0.08]" />
      <div className="flex flex-col gap-4 text-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-white/35">{t.location}</span>
          <p className="mt-1 font-medium text-white/90 flex items-center gap-1.5">📍 {profile.location}</p>
        </div>
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-white/35">{t.about}</span>
          <p className="mt-1 text-xs leading-relaxed text-white/75 bg-black/30 p-3 rounded-xl border border-white/10">{profile.bio}</p>
        </div>
      </div>
    </aside>
  )

  if (!onClose) return content
  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex">
      <button
        type="button"
        aria-label={locale === 'ru' ? 'Закрыть меню' : 'Close drawer'}
        onClick={onClose}
        className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity"
      />
      <div className="relative z-10 h-full w-[84vw] max-w-80 shadow-2xl animate-fade-in">
        {content}
      </div>
    </div>,
    document.body
  )
}
