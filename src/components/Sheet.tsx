import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
}

/** iOS-style bottom sheet. Drag down or tap the backdrop to dismiss. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const controls = useDragControls()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose()
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="glass-strong relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[30px] sm:rounded-[30px]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            dragListener={false}
            dragControls={controls}
            onDragEnd={onDragEnd}
          >
            <div className="touch-none" onPointerDown={(e) => controls.start(e)}>
              <div className="flex justify-center pb-1 pt-3">
                <div className="h-1.5 w-10 rounded-full bg-[var(--faint)]" />
              </div>
              {title ? <h2 className="px-6 pb-2 pt-1 text-lg font-semibold tracking-tight">{title}</h2> : <div className="h-2" />}
            </div>
            <div className="overflow-y-auto px-6" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
