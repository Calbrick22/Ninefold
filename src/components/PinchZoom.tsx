import { animate, motion, useMotionValue } from 'framer-motion'
import { useRef, type ReactNode } from 'react'

const MIN = 1
const MAX = 5

/**
 * Pinch-to-zoom and pan for touch, ctrl/⌘+wheel or trackpad pinch on desktop, plus +/− buttons. Taps that end a gesture are swallowed so cells don't open.
 */
export function PinchZoom({ children, className = '' }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const scale = useMotionValue(1)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; scale: number; cx: number; cy: number; x: number; y: number } | null>(null)
  const pan = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const moved = useRef(false)

  const size = () => {
    const r = box.current!.getBoundingClientRect()
    return { w: r.width, h: r.height, left: r.left, top: r.top }
  }

  const clampSet = (s: number, nx: number, ny: number, animated = false) => {
    const { w, h } = size()
    const cs = Math.min(MAX, Math.max(MIN, s))
    const cx = Math.min(0, Math.max(w - w * cs, nx))
    const cy = Math.min(0, Math.max(h - h * cs, ny))
    if (animated) {
      const t = { type: 'spring', stiffness: 300, damping: 32 } as const
      animate(scale, cs, t)
      animate(x, cx, t)
      animate(y, cy, t)
    } else {
      scale.set(cs)
      x.set(cx)
      y.set(cy)
    }
  }

  /** Zoom to `s`, keeping the screen point (px, py) fixed. */
  const zoomAt = (s: number, px: number, py: number, animated = false) => {
    const { left, top } = size()
    const lx = px - left
    const ly = py - top
    const cs = Math.min(MAX, Math.max(MIN, s))
    const contentX = (lx - x.get()) / scale.get()
    const contentY = (ly - y.get()) / scale.get()
    clampSet(cs, lx - contentX * cs, ly - contentY * cs, animated)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      moved.current = false
      pan.current = { px: e.clientX, py: e.clientY, x: x.get(), y: y.get() }
    }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gesture.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: scale.get(),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        x: x.get(),
        y: y.get(),
      }
      pan.current = null
      moved.current = true
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (g && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const s = Math.min(MAX, Math.max(MIN, (g.scale * dist) / g.dist))
      const { left, top } = size()
      const mx = (a.x + b.x) / 2 - left
      const my = (a.y + b.y) / 2 - top
      // Content point that was under the starting midpoint stays under the current midpoint.
      const contentX = (g.cx - left - g.x) / g.scale
      const contentY = (g.cy - top - g.y) / g.scale
      clampSet(s, mx - contentX * s, my - contentY * s)
      return
    }
    const p = pan.current
    if (p) {
      const dx = e.clientX - p.px
      const dy = e.clientY - p.py
      if (Math.hypot(dx, dy) > 6) moved.current = true
      if (scale.get() > 1.01) clampSet(scale.get(), p.x + dx, p.y + dy)
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) gesture.current = null
    if (pointers.current.size === 1) {
      const [rest] = [...pointers.current.values()]
      pan.current = { px: rest.x, py: rest.y, x: x.get(), y: y.get() }
    }
    if (pointers.current.size === 0) pan.current = null
  }

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && scale.get() === 1) return
    const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))
    if (e.ctrlKey || e.metaKey) zoomAt(scale.get() * factor, e.clientX, e.clientY)
    else clampSet(scale.get(), x.get() - e.deltaX, y.get() - e.deltaY)
  }

  return (
    <div
      ref={box}
      className={`relative touch-none overflow-hidden ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      // Swallow clicks that were really pans/pinches.
      onClickCapture={(e) => {
        if (moved.current) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      <motion.div style={{ scale, x, y, transformOrigin: '0 0' }} className="h-full w-full will-change-transform">
        {children}
      </motion.div>
      <div className="pointer-events-none absolute bottom-2 right-2 flex gap-1.5">
        <button
          className="glass pointer-events-auto grid h-9 w-9 place-items-center rounded-full text-lg"
          aria-label="Zoom out"
          onClick={(e) => {
            const r = box.current!.getBoundingClientRect()
            zoomAt(scale.get() / 1.6, r.left + r.width / 2, r.top + r.height / 2, true)
            e.stopPropagation()
          }}
        >
          −
        </button>
        <button
          className="glass pointer-events-auto grid h-9 w-9 place-items-center rounded-full text-lg"
          aria-label="Zoom in"
          onClick={(e) => {
            const r = box.current!.getBoundingClientRect()
            zoomAt(scale.get() * 1.6, r.left + r.width / 2, r.top + r.height / 2, true)
            e.stopPropagation()
          }}
        >
          +
        </button>
      </div>
    </div>
  )
}
