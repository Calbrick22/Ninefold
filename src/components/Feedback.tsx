import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from './Sheet'
import { Button } from './ui'

interface ConfirmOptions {
  title: string
  message?: ReactNode
  confirmLabel?: string
  danger?: boolean
}

interface Feedback {
  confirm: (o: ConfirmOptions) => Promise<boolean>
  toast: (message: ReactNode, action?: { label: string; onClick: () => void }) => void
}

const Ctx = createContext<Feedback | null>(null)

interface ToastItem {
  id: number
  message: ReactNode
  action?: { label: string; onClick: () => void }
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })),
    [],
  )
  const close = (v: boolean) => {
    pending?.resolve(v)
    setPending(null)
  }
  const toast = useCallback<Feedback['toast']>((message, action) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, message, action }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      <Sheet open={!!pending} onClose={() => close(false)} title={pending?.title}>
        {pending?.message && <div className="pb-5 text-[15px] leading-relaxed text-muted">{pending.message}</div>}
        <div className="flex gap-3">
          <Button variant="subtle" className="flex-1" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant={pending?.danger ? 'danger' : 'primary'} className="flex-1" onClick={() => close(true)}>
            {pending?.confirmLabel ?? 'Confirm'}
          </Button>
        </div>
      </Sheet>
      <ToastStack toasts={toasts} />
    </Ctx.Provider>
  )
}

export function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-strong pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium"
          >
            <span>{t.message}</span>
            {t.action && (
              <button className="font-semibold text-accent" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

export function useFeedback(): Feedback {
  const v = useContext(Ctx)
  if (!v) throw new Error('useFeedback outside provider')
  return v
}
