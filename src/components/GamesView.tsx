import { assetUrl } from "../utils/assetUrl";
import { useState } from 'react'
import { trackMiniAppEvent } from '@/services/analytics'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'
import {
  TicTacToeGame,
  CheckersGame,
  ReversiGame,
  Game2048,
  SlidingPuzzleGame,
  MemoryCardsGame,
} from './games'

export interface GameItem {
  id: string
  title: string
  coverUrl: string
}

interface GamesViewProps {
  locale?: Locale
}

const GAMES_CONFIG: Array<{ id: string; coverUrl: string }> = [
  { id: 'tic-tac-toe', coverUrl: assetUrl('/photos/game1.jpg') },
  { id: 'checkers', coverUrl: assetUrl('/photos/game2.jpg') },
  { id: 'reversi', coverUrl: assetUrl('/photos/game3.jpg') },
  { id: '2048', coverUrl: assetUrl('/photos/game4.jpg') },
  { id: 'sliding-puzzle', coverUrl: assetUrl('/photos/game5.jpg') },
  { id: 'memory-cards', coverUrl: assetUrl('/photos/game6.jpg') },
]

export function GamesView({ locale = 'en' }: GamesViewProps) {
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const t = TRANSLATIONS[locale].games

  const handleBack = () => setSelectedGameId(null)

  if (selectedGameId === 'tic-tac-toe') return <TicTacToeGame onBack={handleBack} />
  if (selectedGameId === 'checkers') return <CheckersGame onBack={handleBack} />
  if (selectedGameId === 'reversi') return <ReversiGame onBack={handleBack} />
  if (selectedGameId === '2048') return <Game2048 onBack={handleBack} />
  if (selectedGameId === 'sliding-puzzle') return <SlidingPuzzleGame onBack={handleBack} />
  if (selectedGameId === 'memory-cards') return <MemoryCardsGame onBack={handleBack} />

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-black/40">
      <h1 className="text-2xl font-bold mb-6 text-white">{t.title}</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {GAMES_CONFIG.map((game) => {
          const title = t.items[game.id as keyof typeof t.items] || game.id
          return (
            <div
              key={game.id}
              onClick={() => { trackMiniAppEvent('game_opened', { game_id: game.id, game_title: title }); setSelectedGameId(game.id); }}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-dark/50 p-2 transition-all cursor-pointer hover:scale-105 hover:border-accent/50 hover:shadow-lg hover:shadow-accent/10"
            >
              <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-neutral-800">
                <img
                  src={game.coverUrl}
                  alt={title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                />
              </div>
              <div className="mt-2 p-1">
                <h3 className="text-sm font-semibold text-white truncate">{title}</h3>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
