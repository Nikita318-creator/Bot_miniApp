import { useState, useRef, useEffect, useCallback } from 'react'

interface PhotoModalProps {
  imageUrl: string
  onClose: () => void
}

const MIN_SCALE = 1
const MAX_SCALE = 4

export function PhotoModal({ imageUrl, onClose }: PhotoModalProps) {
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [animate, setAnimate] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const scaleRef = useRef(1)
  const posRef = useRef({ x: 0, y: 0 })

  const modeRef = useRef<'none' | 'pan' | 'pinch'>('none')
  const panStartRef = useRef({ x: 0, y: 0 })
  const pinchDistRef = useRef(0)
  const pinchScaleRef = useRef(1)
  const pinchCenterRef = useRef({ x: 0, y: 0 })
  const lastTapRef = useRef(0)
  const rafRef = useRef<number | null>(null)

  const clampPos = useCallback((x: number, y: number, s: number) => {
    if (s <= 1) return { x: 0, y: 0 }
    const container = containerRef.current
    const img = imgRef.current
    if (!container || !img) return { x, y }

    const cw = container.clientWidth
    const ch = container.clientHeight
    const iw = img.clientWidth * s
    const ih = img.clientHeight * s

    const maxX = Math.max(0, (iw - cw) / 2)
    const maxY = Math.max(0, (ih - ch) / 2)

    return {
      x: Math.min(Math.max(x, -maxX), maxX),
      y: Math.min(Math.max(y, -maxY), maxY),
    }
  }, [])

  const flushRender = useCallback(() => {
    rafRef.current = null
    setScale(scaleRef.current)
    setPosition({ ...posRef.current })
  }, [])

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(flushRender)
  }, [flushRender])

  const setTransform = useCallback(
    (nextScale: number, nextX: number, nextY: number, withAnim = false, clamp = true) => {
      const s = Math.min(Math.max(MIN_SCALE, nextScale), MAX_SCALE)
      const p = clamp ? clampPos(nextX, nextY, s) : { x: nextX, y: nextY }
      scaleRef.current = s
      posRef.current = p
      setAnimate(withAnim)
      scheduleRender()
    },
    [clampPos, scheduleRender]
  )

  useEffect(() => {
    scaleRef.current = 1
    posRef.current = { x: 0, y: 0 }
    modeRef.current = 'none'
    setScale(1)
    setPosition({ x: 0, y: 0 })
    setAnimate(false)
  }, [imageUrl])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const getCenterRelative = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect()
      return {
        x: clientX - (rect.left + rect.width / 2),
        y: clientY - (rect.top + rect.height / 2),
      }
    }

    const getDist = (t0: Touch, t1: Touch) =>
      Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY)

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const prevScale = scaleRef.current
      const factor = e.ctrlKey ? -0.01 : -0.003
      const nextScale = Math.min(Math.max(MIN_SCALE, prevScale + e.deltaY * factor), MAX_SCALE)

      if (nextScale <= 1.01) {
        setTransform(1, 0, 0, false, true)
        return
      }

      const c = getCenterRelative(e.clientX, e.clientY)
      const ratio = nextScale / prevScale
      const nextX = c.x - (c.x - posRef.current.x) * ratio
      const nextY = c.y - (c.y - posRef.current.y) * ratio
      setTransform(nextScale, nextX, nextY, false, true)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault()
        const t0 = e.touches[0]
        const t1 = e.touches[1]
        modeRef.current = 'pinch'
        pinchDistRef.current = Math.max(1, getDist(t0, t1))
        pinchScaleRef.current = scaleRef.current
        pinchCenterRef.current = getCenterRelative(
          (t0.clientX + t1.clientX) / 2,
          (t0.clientY + t1.clientY) / 2
        )
        panStartRef.current = { ...posRef.current }
        setAnimate(false)
        return
      }

      if (e.touches.length === 1) {
        const t = e.touches[0]
        const now = Date.now()
        if (now - lastTapRef.current < 280) {
          lastTapRef.current = 0
          modeRef.current = 'none'
          if (scaleRef.current > 1.05) {
            setTransform(1, 0, 0, true, true)
          } else {
            const c = getCenterRelative(t.clientX, t.clientY)
            const target = 2.5
            const ratio = target / scaleRef.current
            setTransform(target, -c.x * (ratio - 1), -c.y * (ratio - 1), true, true)
          }
          return
        }
        lastTapRef.current = now

        if (scaleRef.current > 1) {
          e.preventDefault()
          modeRef.current = 'pan'
          panStartRef.current = {
            x: t.clientX - posRef.current.x,
            y: t.clientY - posRef.current.y,
          }
          setAnimate(false)
        }
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (modeRef.current === 'pinch' && e.touches.length >= 2) {
        e.preventDefault()
        const t0 = e.touches[0]
        const t1 = e.touches[1]
        const dist = getDist(t0, t1)
        const nextScale = Math.min(
          Math.max(MIN_SCALE, pinchScaleRef.current * (dist / pinchDistRef.current)),
          MAX_SCALE
        )

        const prevScale = pinchScaleRef.current
        const ratio = nextScale / prevScale
        const c = pinchCenterRef.current
        const nextX = c.x - (c.x - panStartRef.current.x) * ratio
        const nextY = c.y - (c.y - panStartRef.current.y) * ratio

        setTransform(nextScale, nextX, nextY, false, false)
        return
      }

      if (modeRef.current === 'pan' && e.touches.length === 1 && scaleRef.current > 1) {
        e.preventDefault()
        const t = e.touches[0]
        const rawX = t.clientX - panStartRef.current.x
        const rawY = t.clientY - panStartRef.current.y
        setTransform(scaleRef.current, rawX, rawY, false, false)
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        modeRef.current = 'none'
        if (scaleRef.current <= 1.05) {
          setTransform(1, 0, 0, true, true)
        } else {
          setTransform(scaleRef.current, posRef.current.x, posRef.current.y, true, true)
        }
      } else if (e.touches.length === 1 && scaleRef.current > 1) {
        const t = e.touches[0]
        modeRef.current = 'pan'
        panStartRef.current = {
          x: t.clientX - posRef.current.x,
          y: t.clientY - posRef.current.y,
        }
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchstart', onTouchStart, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: false })
    el.addEventListener('touchcancel', onTouchEnd, { passive: false })

    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [setTransform])

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scaleRef.current <= 1) return
    modeRef.current = 'pan'
    panStartRef.current = {
      x: e.clientX - posRef.current.x,
      y: e.clientY - posRef.current.y,
    }
    setAnimate(false)
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (modeRef.current !== 'pan' || scaleRef.current <= 1) return
    setTransform(
      scaleRef.current,
      e.clientX - panStartRef.current.x,
      e.clientY - panStartRef.current.y,
      false,
      false
    )
  }

  const handleMouseUp = () => {
    if (modeRef.current !== 'pan') return
    modeRef.current = 'none'
    setTransform(scaleRef.current, posRef.current.x, posRef.current.y, true, true)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md select-none touch-none"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-5 right-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-all active:scale-95"
        title="Close (Esc)"
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <div
        ref={containerRef}
        className="relative flex h-full w-full items-center justify-center overflow-hidden p-4 touch-none"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <img
          ref={imgRef}
          src={imageUrl}
          alt="Full screen photo"
          className={`max-h-[85vh] max-w-[90vw] object-contain will-change-transform ${
            animate ? 'transition-transform duration-150 ease-out' : 'transition-none'
          } ${scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
          style={{
            transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${scale})`,
          }}
          draggable={false}
        />
      </div>
    </div>
  )
}
