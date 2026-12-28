import React, { useState } from 'react'

export const InitDataDebugBadge: React.FC = () => {
  const [copied, setCopied] = useState(false)
  const rawInitData =
    (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) || ''

  if (!rawInitData) {
    return null
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(rawInitData)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = rawInitData
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <div className="fixed bottom-16 left-2 z-[9999] max-w-[94vw] rounded-xl border border-white/20 bg-black/90 p-2.5 text-[10px] text-lime-300 shadow-2xl">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-mono font-bold text-white/80">INIT_DATA</span>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/25"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="max-h-20 overflow-y-auto break-all select-all font-mono">
        {rawInitData}
      </div>
    </div>
  )
}
