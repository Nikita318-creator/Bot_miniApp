import { assetUrl } from "../utils/assetUrl";
import React, { useEffect, useState } from 'react'
import { subscriptionService } from '@/services/subscriptionService'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface BasePaywallModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccessPurchase?: () => void
  title?: string
  subtitle?: string
  locale?: Locale
}

const PRIVACY_AND_TERMS_URL = 'https://sites.google.com/view/aicgprivacy/'
const BENEFIT_ICONS = ['❤️', '🔥', '😍', '💕', '💖']

export const BasePaywallModal: React.FC<BasePaywallModalProps> = ({
  isOpen,
  onClose,
  onSuccessPurchase,
  title,
  locale = 'en',
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [debugText, setDebugText] = useState('')
  const t = TRANSLATIONS[locale].basePaywall
  const priceStars = subscriptionService.monthlyPriceStars

  useEffect(() => {
    if (!isOpen) return
    const syncDebug = () => {
      const d = subscriptionService.debugState
      setDebugText(`uid=${d.userId ?? '-'} len=${d.initDataLen} inv=${d.hasOpenInvoice ? 1 : 0} ${d.lastStatus}`)
    }
    syncDebug()
    return subscriptionService.subscribe(syncDebug)
  }, [isOpen])

  if (!isOpen) return null

  const runAction = async (fn: () => Promise<boolean>, onOk?: () => void) => {
    setIsLoading(true)
    try {
      const ok = await fn()
      const d = subscriptionService.debugState
      setDebugText(`uid=${d.userId ?? '-'} len=${d.initDataLen} inv=${d.hasOpenInvoice ? 1 : 0} ${d.lastStatus}`)
      if (ok) {
        onOk?.()
        onClose()
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-6 animate-fade-in">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-gradient-to-b from-[#2C2C2E] via-[#1A1A1A] to-[#000000] border border-white/10 shadow-2xl text-white">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white/80 transition-colors hover:bg-black/70 hover:text-white"
        >
          ✕
        </button>
        <div className="grid grid-cols-1 md:grid-cols-12 p-8 gap-8 items-center">
          <div className="md:col-span-5 flex flex-col items-center text-center md:items-start md:text-left">
            <div className="relative mb-4 h-28 w-28 overflow-hidden rounded-full border-2 border-white/10 shadow-lg">
              <img src={assetUrl('/avatars/1.jpg')} alt="Premium Companion" className="h-full w-full object-cover" />
            </div>
            <h2 className="text-2xl font-bold leading-tight mb-4">{title || t.defaultTitle}</h2>
            <ul className="space-y-2 text-sm text-white/90 font-medium">
              {t.benefits.map((label, idx) => (
                <li key={label} className="flex items-center gap-2">
                  {BENEFIT_ICONS[idx] || '❤️'} {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="md:col-span-7 flex flex-col justify-center space-y-5">
            <div className="pt-2">
              <div className="relative rounded-2xl p-5 border border-[#3390EC] bg-[#333333] shadow-lg shadow-blue-500/10">
                <div className="absolute -top-3 left-5 rounded-full bg-[#3390EC] px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-md">
                  Telegram Stars
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white/80 mb-1">
                      {locale === 'ru' ? 'Подписка на 1 месяц (30 дней)' : 'Monthly Subscription (30 days)'}
                    </div>
                    <div className="text-2xl font-bold text-[#34C759]">⭐ {priceStars} Stars</div>
                  </div>
                  <div className="h-6 w-6 rounded-full bg-[#3390EC] flex items-center justify-center text-xs">✓</div>
                </div>
              </div>
            </div>
            <p className="text-center text-xs text-white/50">{t.cancelAnytime}</p>
            <button
              onClick={() => runAction(() => subscriptionService.purchasePlan('monthly', locale), onSuccessPurchase)}
              disabled={isLoading}
              className="w-full py-4 rounded-2xl font-semibold text-lg transition-all duration-200 shadow-lg active:scale-95 disabled:opacity-50 bg-[#34C759] hover:bg-[#2fb24f] text-white shadow-green-900/30"
            >
              {isLoading
                ? t.processing
                : locale === 'ru'
                  ? `⭐ Оплатить ${priceStars} Stars (30 дней)`
                  : `⭐ Pay ${priceStars} Stars (30 days)`}
            </button>
            {debugText && (
              <div className="break-all text-center text-[11px] text-amber-300/90">
                {debugText}
              </div>
            )}
            <div className="flex justify-center gap-6 text-xs text-white/40 pt-1">
              <button onClick={() => runAction(() => subscriptionService.restorePurchases())} className="hover:text-white/70">
                {t.restore}
              </button>
              <span>•</span>
              <a href={PRIVACY_AND_TERMS_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white/70">
                {t.terms}
              </a>
              <span>•</span>
              <a href={PRIVACY_AND_TERMS_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white/70">
                {t.privacy}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
