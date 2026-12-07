import { AnimatePresence, motion } from 'framer-motion'

export interface RippleItem {
  id: number
  x: number
  y: number
  /** Diagonal of the tapped element, used to size the ripple. */
  diag: number
}

/**
 * Gentle water-like ripples in `color`, spreading from where the tile was tapped:
 * a soft glow that floods the tile, then three fading rings that drift a little past
 * its edges. Place inside a `relative` element.
 */
export function Ripples({ items, color }: { items: RippleItem[]; color: string }) {
  return (
    <>
      {/* Glow, clipped to the tile */}
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
        <AnimatePresence>
          {items.map((r) => {
            const size = r.diag * 2.2
            return (
              <motion.span
                key={r.id}
                className="absolute rounded-full"
                style={{
                  left: r.x - size / 2,
                  top: r.y - size / 2,
                  width: size,
                  height: size,
                  background: `radial-gradient(circle, color-mix(in oklab, ${color} 80%, transparent) 0%, color-mix(in oklab, ${color} 35%, transparent) 35%, transparent 62%)`,
                }}
                initial={{ scale: 0, opacity: 1 }}
                animate={{ scale: 1, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ scale: { duration: 0.8, ease: [0.2, 0.65, 0.3, 1] }, opacity: { duration: 0.9, ease: 'easeIn' } }}
              />
            )
          })}
        </AnimatePresence>
      </span>
      {/* Rings, free to spread just beyond the tile */}
      <span className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
        <AnimatePresence>
          {items.flatMap((r) =>
            [0, 1, 2].map((i) => {
              const size = r.diag * 1.55
              return (
                <motion.span
                  key={`${r.id}-${i}`}
                  className="absolute rounded-full"
                  style={{
                    left: r.x - size / 2,
                    top: r.y - size / 2,
                    width: size,
                    height: size,
                    border: `${2.5 - i * 0.6}px solid ${color}`,
                    boxShadow: `0 0 12px color-mix(in oklab, ${color} 50%, transparent)`,
                  }}
                  initial={{ scale: 0.05, opacity: 0.9 - i * 0.2 }}
                  animate={{ scale: 1, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1, delay: i * 0.15, ease: [0.15, 0.6, 0.35, 1] }}
                />
              )
            }),
          )}
        </AnimatePresence>
      </span>
    </>
  )
}
