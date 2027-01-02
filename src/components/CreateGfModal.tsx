import { assetUrl } from "../utils/assetUrl";
import { useEffect, useRef, useState } from 'react'
import { trackMiniAppEvent } from '@/services/analytics'
import { getOnboardingSteps } from './onboardingData'
import { CreatedGf } from './CreateGfView'
import { subscriptionService } from '@/services/subscriptionService'
import { useSubscription } from '@/hooks/useSubscription'
import { BasePaywallModal } from './BasePaywallModal'
import { TRANSLATIONS, type Locale } from '@/i18n/locale'

interface CreateGfModalProps {
  isOpen: boolean
  onClose: () => void
  onCreate: (gf: CreatedGf) => void
  locale?: Locale
}

export function CreateGfModal({ isOpen, onClose, onCreate, locale = 'en' }: CreateGfModalProps) {
  const { active: hasSubscription } = useSubscription()
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [customName, setCustomName] = useState('')
  const [isPaywallOpen, setIsPaywallOpen] = useState(false)

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)

  const t = TRANSLATIONS[locale].createModal
  const steps = getOnboardingSteps(locale)
  const totalSteps = steps.length
  const isLastStep = currentStepIndex === totalSteps - 1

  useEffect(() => {
    if (!isOpen) return
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0
      }
    })
  }, [isOpen, currentStepIndex])

  useEffect(() => {
    if (!isOpen || !isLastStep) return

    const viewport = window.visualViewport
    let rafId = 0

    const scrollInputIntoView = () => {
      if (document.activeElement !== nameInputRef.current) return
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        nameInputRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        })
      })
    }

    viewport?.addEventListener('resize', scrollInputIntoView)
    viewport?.addEventListener('scroll', scrollInputIntoView)

    return () => {
      cancelAnimationFrame(rafId)
      viewport?.removeEventListener('resize', scrollInputIntoView)
      viewport?.removeEventListener('scroll', scrollInputIntoView)
    }
  }, [isOpen, isLastStep])

  if (!isOpen) return null

  const currentStep = steps[currentStepIndex]
  const isNextDisabled = isLastStep ? !customName.trim() : !answers[currentStep.id]

  const handleClose = () => {
    setCurrentStepIndex(0)
    setAnswers({})
    setCustomName('')
    setIsPaywallOpen(false)
    onClose()
  }

  const getRoleLabel = (characterId: string): string => {
    switch (characterId) {
      case 'arrogant': return t.roles.arrogant
      case 'gentle': return t.roles.gentle
      case 'shy': return t.roles.shy
      case 'playful': return t.roles.playful
      default: return t.roles.custom
    }
  }

  const getOptionLabel = (stepId: number, optionId: string | undefined, fallback: string): string => {
    const step = steps.find((s) => s.id === stepId)
    return step?.options?.find((o) => o.id === optionId)?.label || fallback
  }

  const completeCreation = () => {
    const eyeChoice = answers[1]
    let chosenAvatarNumber = 1
    switch (eyeChoice) {
      case 'almond': chosenAvatarNumber = Math.random() < 0.5 ? 1 : 2; break
      case 'big_doe': chosenAvatarNumber = Math.random() < 0.5 ? 3 : 4; break
      case 'glowing_red': chosenAvatarNumber = Math.random() < 0.5 ? 5 : 6; break
      case 'mysterious_purple': chosenAvatarNumber = Math.random() < 0.5 ? 7 : 8; break
      default: chosenAvatarNumber = Math.floor(Math.random() * 8) + 1
    }

    const personality = getOptionLabel(3, answers[3], locale === 'ru' ? 'Игривая' : 'Playful')
    const body = getOptionLabel(2, answers[2], locale === 'ru' ? 'Песочные часы' : 'Hourglass')
    const newGf: CreatedGf = {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      role: answers[3] ? getRoleLabel(answers[3]) : t.defaultRole,
      category: 'AI Girls',
      avatar: assetUrl(`/avatars/myGF${chosenAvatarNumber}.jpg`),
      status: 'Active',
      description: t.description
        .replace('{personality}', personality)
        .replace('{body}', body),
    }

    trackMiniAppEvent('gf_create_settings_selected', {
      character_id: newGf.id,
      locale,
      avatar_number: chosenAvatarNumber,
      eye_choice: answers[1] || null,
      body_choice: answers[2] || null,
      body_label: body,
      role_choice: answers[3] || null,
      personality_label: personality,
      has_custom_name: Boolean(customName.trim()),
      custom_name_length: customName.trim().length,
      answers_count: Object.keys(answers).length,
    });
    onCreate(newGf)
    handleClose()
  }

  const handleNext = () => {
    if (isNextDisabled) return
    if (isLastStep) {
      if (!hasSubscription) setIsPaywallOpen(true)
      else completeCreation()
    } else {
      setCurrentStepIndex((prev) => prev + 1)
    }
  }

  const progressPercentage = ((currentStepIndex + 1) / totalSteps) * 100

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-lg p-6 animate-in fade-in duration-200">
        <div className="relative w-full max-w-4xl h-[90dvh] overflow-hidden rounded-3xl border border-white/10 bg-neutral-900 shadow-2xl flex flex-col">
          <div className="w-full bg-white/5 h-2">
            <div className="h-full bg-gradient-to-r from-pink-500 to-purple-600 transition-all duration-300 ease-out" style={{ width: `${progressPercentage}%` }} />
          </div>
          <div className="flex items-center justify-between px-8 pt-6 pb-2">
            <span className="text-sm font-bold uppercase tracking-wider text-pink-400">
              {t.stepOf.replace('{current}', String(currentStepIndex + 1)).replace('{total}', String(totalSteps))}
            </span>
            <button type="button" onClick={handleClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition text-lg font-bold">✕</button>
          </div>
          <div
            ref={scrollContainerRef}
            className="px-8 pb-8 flex-1 flex flex-col items-center text-center overflow-y-auto overscroll-contain"
          >
            <div className="relative my-4 h-64 w-64 shrink-0 overflow-hidden rounded-3xl ring-4 ring-pink-500/30 shadow-2xl shadow-pink-500/20">
              <img src={currentStep.avatar} alt={currentStep.title} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.src = assetUrl('/photos/pic1.jpg') }} />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-display mb-2">{currentStep.title}</h2>
            <p className="text-base sm:text-lg text-white/70 mb-8 max-w-xl">{currentStep.subtitle}</p>
            {currentStep.type === 'single' && currentStep.options && (
              <div className="w-full max-w-2xl space-y-3.5 mb-8">
                {currentStep.options.map((opt) => {
                  const isSelected = answers[currentStep.id] === opt.id
                  return (
                    <button key={opt.id} type="button" onClick={() => setAnswers((prev) => ({ ...prev, [currentStep.id]: opt.id }))}
                      className={`w-full flex items-center justify-between p-5 rounded-2xl border text-left transition-all ${isSelected ? 'border-pink-500 bg-pink-500/15 ring-2 ring-pink-500/50 scale-[1.01]' : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'}`}>
                      <div className="pr-4">
                        <div className="text-base sm:text-lg font-bold text-white">{opt.label}</div>
                        {opt.description && <div className="text-sm text-white/60 mt-1">{opt.description}</div>}
                      </div>
                      <div className={`h-6 w-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'border-pink-500 bg-pink-500' : 'border-white/40 bg-transparent'}`}>
                        {isSelected && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
            {currentStep.type === 'text' && (
              <div className="w-full max-w-lg mb-8">
                <input
                  ref={nameInputRef}
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onFocus={() => {
                    setTimeout(() => {
                      nameInputRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      })
                    }, 250)
                  }}
                  placeholder={currentStep.placeholder}
                  className="w-full rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-center text-xl text-white placeholder-white/30 outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/50 transition-all shadow-inner scroll-my-6"
                />
              </div>
            )}
            <div className="w-full max-w-2xl mt-auto pt-2">
              <button type="button" disabled={isNextDisabled} onClick={handleNext}
                className={`w-full rounded-2xl py-4 text-base font-bold uppercase tracking-wider text-white transition-all shadow-xl ${isNextDisabled ? 'bg-neutral-800 text-white/30 cursor-not-allowed shadow-none' : 'bg-gradient-to-r from-pink-500 to-purple-600 hover:scale-[1.01] active:scale-[0.99] shadow-pink-500/30'}`}>
                {isLastStep ? t.meetIdeal : t.continueBtn}
              </button>
            </div>
          </div>
        </div>
      </div>
      <BasePaywallModal
        isOpen={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        onSuccessPurchase={async () => {
          const active = await subscriptionService.checkSubscriptionStatus(true)
          if (active) completeCreation()
        }}
        locale={locale}
      />
    </>
  )
}
