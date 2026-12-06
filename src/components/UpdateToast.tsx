import { AnimatePresence, motion } from 'framer-motion'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { SparkIcon } from './Icons'

/** Subtle prompt shown when a new service worker is waiting. */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Check for updates hourly while the app stays open.
      if (registration) setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000)
    },
  })

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.button
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          onClick={() => updateServiceWorker(true)}
          className="glass-strong fixed left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
          style={{ top: 'max(env(safe-area-inset-top), 12px)' }}
        >
          <SparkIcon size={16} className="text-accent" />
          New version available, tap to refresh
        </motion.button>
      )}
    </AnimatePresence>
  )
}
