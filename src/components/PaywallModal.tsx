
import { useState } from 'react'
import { assetUrl } from '../utils/assetUrl'
import { COIN_PACKS, coinService, type CoinPackCoins } from '@/services/coinService'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface PaywallModalProps {
  onClose: () => void
  onBuyCoins?: (amount: number) => void
  locale?: Locale
}

export function PaywallModal({ onClose, onBuyCoins, locale = 'en' }: PaywallModalProps) {
  const [buyingCoins, setBuyingCoins] = useState<CoinPackCoins | null>(null)
  const [errorText, setErrorText] = useState<string | null>(null)
  const t = TRANSLATIONS[locale].paywall

  const handleBuyPack = async (coins: CoinPackCoins) => {
    if (buyingCoins !== null) return
    setErrorText(null)
    setBuyingCoins(coins)
    try {
      const ok = await coinService.purchasePack(coins, locale)
      if (ok) {
        onBuyCoins?.(coins)
        onClose()
      } else {
        setErrorText(
          locale === 'ru'
            ? 'Оплата не прошла или была отменена'
            : 'Payment was cancelled or failed'
        )
      }
    } finally {
      setBuyingCoins(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-md flex-col rounded-3xl border border-white/10 bg-surface-dark/95 p-6 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">{t.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {COIN_PACKS.map((pack) => {
            const isBuying = buyingCoins === pack.coins
            const priceLabel = `⭐ ${pack.stars}`
            return (
              <div
                key={pack.coins}
                className="relative flex flex-col items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4 text-center transition-all hover:border-purple-500/50 hover:bg-white/10"
              >
                {pack.badge && (
                  <span className="absolute -top-2.5 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 px-2 py-0.5 text-[10px] font-black tracking-wider text-black shadow">
                    {pack.badge}
                  </span>
                )}
                <img
                  src={assetUrl(pack.imagePath)}
                  alt={`${pack.coins} coins`}
                  className="h-12 w-12 object-contain mb-2"
                  onError={(e) => {
                    ;(e.target as HTMLElement).style.display = 'none'
                  }}
                />
                <span className="text-lg font-bold text-white mb-1">🪙 {pack.coins}</span>
                <button
                  type="button"
                  disabled={buyingCoins !== null}
                  onClick={() => handleBuyPack(pack.coins)}
                  className="mt-2 w-full rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 py-2 text-xs font-semibold text-white shadow-md hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                >
                  {isBuying ? '...' : t.buyFor.replace('{price}', priceLabel)}
                </button>
              </div>
            )
          })}
        </div>

        {errorText && (
          <p className="mt-4 text-center text-xs font-medium text-red-400">{errorText}</p>
        )}
      </div>
    </div>
  )
}