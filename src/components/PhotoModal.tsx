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
  const [isInteracting, setIsInteracting] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const scaleRef = useRef(1)
  const posRef = useRef({ x: 0, y: 0 })
  const dragStartRef = useRef({ x: 0, y: 0 })
  const pinchStartDistRef = useRef<number | null>(null)
  const pinchStartScaleRef = useRef(1)
  const lastTapRef = useRef(0)

  const clampPosition = useCallback((nextX: number, nextY: number, currentScale: number) => {
    if (currentScale <= 1) return { x: 0, y: 0 }

    const container = containerRef.current
    const img = imgRef.current
    if (!container || !img) return { x: nextX, y: nextY }

    const cw = container.clientWidth
    const ch = container.clientHeight
    const iw = img.clientWidth * currentScale
    const ih = img.clientHeight * currentScale

    const maxX = Math.max(0, (iw - cw) / 2)
    const maxY = Math.max(0, (ih - ch) / 2)

    return {
      x: Math.min(Math.max(nextX, -maxX), maxX),
      y: Math.min(Math.max(nextY, -maxY), maxY),
    }
  }, [])

  const applyTransform = useCallback(
    (nextScale: number, nextPos: { x: number; y: number }, shouldClamp = true) => {
      const clampedScale = Math.min(Math.max(MIN_SCALE, nextScale), MAX_SCALE)
      const finalPos = shouldClamp ? clampPosition(nextPos.x, nextPos.y, clampedScale) : nextPos

      scaleRef.current = clampedScale
      posRef.current = finalPos
      setScale(clampedScale)
      setPosition(finalPos)
    },
    [clampPosition]
  )

  useEffect(() => {
    scaleRef.current = 1
    posRef.current = { x: 0, y: 0 }
    pinchStartDistRef.current = null
    setScale(1)
    setPosition({ x: 0, y: 0 })
    setIsInteracting(false)
  }, [imageUrl])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = e.ctrlKey ? -0.01 : -0.004
      const nextScale = scaleRef.current + e.deltaY * factor
      applyTransform(nextScale, posRef.current, true)
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [applyTransform])

  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX
    const dy = touches[0].clientY - touches[1].clientY
    return Math.hypot(dx, dy)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches)
      pinchStartScaleRef.current = scaleRef.current
      dragStartRef.current = { ...posRef.current }
      setIsInteracting(true)
      return
    }

    if (e.touches.length === 1) {
      const now = Date.now()
      if (now - lastTapRef.current < 280) {
        const targetScale = scaleRef.current > 1.05 ? 1 : 2.5
        applyTransform(targetScale, { x: 0, y: 0 }, true)
        lastTapRef.current = 0
        return
      }
      lastTapRef.current = now

      if (scaleRef.current > 1) {
        setIsInteracting(true)
        dragStartRef.current = {
          x: e.touches[0].clientX - posRef.current.x,
          y: e.touches[0].clientY - posRef.current.y,
        }
      }
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      e.preventDefault()
      const dist = getTouchDistance(e.touches)
      const nextScale = pinchStartScaleRef.current * (dist / pinchStartDistRef.current)
      applyTransform(nextScale, posRef.current, false)
      return
    }

    if (e.touches.length === 1 && isInteracting && scaleRef.current > 1) {
      e.preventDefault()
      applyTransform(
        scaleRef.current,
        {
          x: e.touches[0].clientX - dragStartRef.current.x,
          y: e.touches[0].clientY - dragStartRef.current.y,
        },
        false
      )
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null
    }
    if (e.touches.length === 0) {
      setIsInteracting(false)
      if (scaleRef.current <= 1.01) {
        applyTransform(1, { x: 0, y: 0 }, true)
      } else {
        applyTransform(scaleRef.current, posRef.current, true)
      }
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scaleRef.current <= 1) return
    setIsInteracting(true)
    dragStartRef.current = {
      x: e.clientX - posRef.current.x,
      y: e.clientY - posRef.current.y,
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isInteracting || scaleRef.current <= 1) return
    applyTransform(
      scaleRef.current,
      {
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      },
      false
    )
  }

  const handleMouseUp = () => {
    if (!isInteracting) return
    setIsInteracting(false)
    if (scaleRef.current <= 1.01) {
      applyTransform(1, { x: 0, y: 0 }, true)
    } else {
      applyTransform(scaleRef.current, posRef.current, true)
    }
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
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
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
            isInteracting ? 'transition-none' : 'transition-transform duration-100 ease-out'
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
