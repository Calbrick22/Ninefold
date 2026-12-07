import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckIcon } from './Icons'

/** Full-screen burst shown when the nightly check-in is finished; bigger at 100%. */
export function Celebration({ state }: { state: null | { perfect: boolean } }) {
  const reduce = useReducedMotion()
  const n = state?.perfect ? 28 : 12
  const colors = ['var(--accent)', '#a78bfa', '#fbbf24', '#f472b6', '#60a5fa', '#34d399']
  return (
    <AnimatePresence>
      {state && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-black/30 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="relative grid place-items-center">
            {!reduce &&
              Array.from({ length: n }, (_, i) => {
                const angle = (i / n) * Math.PI * 2
                const dist = (state.perfect ? 150 : 95) * (0.7 + ((i * 37) % 10) / 25)
                return (
                  <motion.span
                    key={i}
                    className="absolute rounded-full"
                    style={{ width: i % 3 ? 8 : 12, height: i % 3 ? 8 : 12, background: colors[i % colors.length] }}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                    animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: [0, 1.2, 0.8], opacity: [1, 1, 0] }}
                    transition={{ duration: state.perfect ? 1.3 : 0.9, ease: [0.2, 0.7, 0.3, 1], delay: 0.1 }}
                  />
                )
              })}
            <motion.div
              className="grid place-items-center rounded-full bg-accent text-on-accent shadow-[0_0_80px_var(--accent)]"
              style={{ width: state.perfect ? 120 : 96, height: state.perfect ? 120 : 96 }}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            >
              <CheckIcon size={state.perfect ? 60 : 48} strokeWidth={2.6} />
            </motion.div>
            <motion.p
              className="absolute top-full mt-6 whitespace-nowrap text-xl font-bold text-white"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              {state.perfect ? 'Perfect night ✦' : 'Checked in'}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
