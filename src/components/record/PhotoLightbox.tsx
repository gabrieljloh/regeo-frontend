import { useCallback, useEffect, useRef, useState } from 'react'

interface PhotoLightboxProps {
  photos: string[]
  initialIndex: number
  onClose: () => void
}

const MAX_SCALE = 5
const MIN_SCALE = 1
const SWIPE_THRESHOLD = 50

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function PhotoLightbox({ photos, initialIndex, onClose }: PhotoLightboxProps) {
  const [index, setIndex] = useState(initialIndex)
  const [scale, setScale] = useState(1)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)

  // Espelha o estado em refs para os listeners nativos de toque lerem valores atuais
  const scaleRef = useRef(scale)
  const txRef = useRef(tx)
  const tyRef = useRef(ty)
  scaleRef.current = scale
  txRef.current = tx
  tyRef.current = ty

  const wrapRef = useRef<HTMLDivElement>(null)

  const resetZoom = useCallback(() => { setScale(1); setTx(0); setTy(0) }, [])

  const showPrev = useCallback(() => { setIndex((i) => Math.max(0, i - 1)); resetZoom() }, [resetZoom])
  const showNext = useCallback(() => { setIndex((i) => Math.min(photos.length - 1, i + 1)); resetZoom() }, [resetZoom, photos.length])

  const toggleZoom = useCallback(() => {
    if (scaleRef.current > 1) resetZoom()
    else setScale(2.5)
  }, [resetZoom])

  // Teclado: Esc fecha, setas navegam
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') showPrev()
      else if (e.key === 'ArrowRight') showNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, showPrev, showNext])

  // Gestos de toque via listeners nativos (precisam de { passive: false } p/ preventDefault)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return

    const g = {
      mode: 'none' as 'none' | 'pan' | 'pinch' | 'swipe',
      startX: 0, startY: 0, startTx: 0, startTy: 0,
      startDist: 0, startScale: 1, swipeDx: 0,
    }

    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        g.mode = 'pinch'
        g.startDist = dist(e.touches)
        g.startScale = scaleRef.current
      } else if (e.touches.length === 1) {
        g.startX = e.touches[0].clientX
        g.startY = e.touches[0].clientY
        g.startTx = txRef.current
        g.startTy = tyRef.current
        g.swipeDx = 0
        g.mode = scaleRef.current > 1 ? 'pan' : 'swipe'
      }
    }

    const onMove = (e: TouchEvent) => {
      if (g.mode === 'pinch' && e.touches.length === 2) {
        e.preventDefault()
        setScale(clamp(g.startScale * (dist(e.touches) / g.startDist), MIN_SCALE, MAX_SCALE))
      } else if (g.mode === 'pan' && e.touches.length === 1) {
        e.preventDefault()
        setTx(g.startTx + (e.touches[0].clientX - g.startX))
        setTy(g.startTy + (e.touches[0].clientY - g.startY))
      } else if (g.mode === 'swipe' && e.touches.length === 1) {
        g.swipeDx = e.touches[0].clientX - g.startX
      }
    }

    const onEnd = (e: TouchEvent) => {
      if (g.mode === 'swipe') {
        if (g.swipeDx > SWIPE_THRESHOLD) showPrev()
        else if (g.swipeDx < -SWIPE_THRESHOLD) showNext()
      } else if (g.mode === 'pinch' && scaleRef.current < 1.05) {
        resetZoom()
      }
      if (e.touches.length === 0) g.mode = 'none'
    }

    el.addEventListener('touchstart', onStart, { passive: false })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [showPrev, showNext, resetZoom])

  // Mouse: arrastar p/ mover quando ampliada (desktop)
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startTx: 0, startTy: 0 })
  const onMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, startTx: tx, startTy: ty }
  }
  const onMouseMove = (e: React.MouseEvent) => {
    const d = dragRef.current
    if (!d.active) return
    setTx(d.startTx + (e.clientX - d.startX))
    setTy(d.startTy + (e.clientY - d.startY))
  }
  const endDrag = () => { dragRef.current.active = false }

  // Roda do mouse: zoom (desktop)
  const onWheel = (e: React.WheelEvent) => {
    const nextScale = clamp(scaleRef.current - e.deltaY * 0.002, MIN_SCALE, MAX_SCALE)
    if (nextScale === 1) resetZoom()
    else setScale(nextScale)
  }

  const canPrev = index > 0
  const canNext = index < photos.length - 1
  const multiple = photos.length > 1

  const arrowBtnStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'rgba(255,255,255,0.18)',
    color: '#fff',
    border: 'none',
    borderRadius: '50%',
    width: 44,
    height: 44,
    fontSize: '1.6rem',
    lineHeight: 1,
    cursor: 'pointer',
    zIndex: 2,
  }

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.92)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 3000,
        overflow: 'hidden',
      }}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onClose() }}
        aria-label="Fechar"
        style={{
          position: 'absolute',
          top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          right: 16,
          background: 'rgba(255,255,255,0.18)',
          color: '#fff',
          border: 'none',
          borderRadius: '50%',
          width: 40,
          height: 40,
          fontSize: '1.5rem',
          lineHeight: 1,
          cursor: 'pointer',
          zIndex: 2,
        }}
      >
        ×
      </button>

      {multiple && canPrev && (
        <button
          onClick={(e) => { e.stopPropagation(); showPrev() }}
          aria-label="Foto anterior"
          style={{ ...arrowBtnStyle, left: 12 }}
        >
          ‹
        </button>
      )}
      {multiple && canNext && (
        <button
          onClick={(e) => { e.stopPropagation(); showNext() }}
          aria-label="Próxima foto"
          style={{ ...arrowBtnStyle, right: 12 }}
        >
          ›
        </button>
      )}

      <div
        ref={wrapRef}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={toggleZoom}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        onWheel={onWheel}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          boxSizing: 'border-box',
          touchAction: 'none',
        }}
      >
        <img
          src={photos[index]}
          alt={`Foto ${index + 1}`}
          draggable={false}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            borderRadius: 8,
            userSelect: 'none',
            transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
            transformOrigin: 'center center',
            cursor: scale > 1 ? 'grab' : 'zoom-in',
          }}
        />
      </div>

      {multiple && (
        <div
          style={{
            position: 'absolute',
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
            left: '50%',
            transform: 'translateX(-50%)',
            color: '#fff',
            fontSize: '0.85rem',
            background: 'rgba(0,0,0,0.4)',
            padding: '0.25rem 0.75rem',
            borderRadius: 999,
          }}
        >
          {index + 1} / {photos.length}
        </div>
      )}
    </div>
  )
}
