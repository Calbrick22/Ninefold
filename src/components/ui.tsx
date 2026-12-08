import { motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'

type Variant = 'primary' | 'ghost' | 'danger' | 'subtle'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-semibold',
  ghost: 'glass text-fg',
  subtle: 'bg-cell text-fg border border-hairline',
  danger: 'bg-[oklch(0.62_0.2_25)] text-white font-semibold',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: HTMLMotionProps<'button'> & { variant?: Variant; children: ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
}

export function Card({ className = '', children, ...rest }: HTMLMotionProps<'div'> & { children: ReactNode }) {
  return (
    <motion.div className={`glass rounded-[24px] p-5 ${className}`} {...rest}>
      {children}
    </motion.div>
  )
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  id,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  /** Unique id so multiple controls animate independently. */
  id: string
}) {
  return (
    <div className="tile relative flex rounded-2xl p-1" role="radiogroup">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative min-h-10 flex-1 rounded-xl px-3 text-sm font-medium transition-colors ${active ? 'text-fg' : 'text-muted'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-xl bg-[var(--glass-strong)] shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function PageHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pb-4 pt-2">
      <div className="min-w-0">
        {subtitle && <p className="text-[14px] font-medium text-muted">{subtitle}</p>}
        <h1 className="truncate text-[28px] font-bold tracking-tight">{title}</h1>
      </div>
      {right}
    </header>
  )
}

export function FreqBadge({ frequency }: { frequency: 'daily' | 'weekly' | 'monthly' }) {
  const letter = frequency === 'daily' ? 'D' : frequency === 'weekly' ? 'W' : 'M'
  return (
    <span
      title={frequency}
      className="inline-flex h-4 min-w-4 items-center justify-center rounded-[5px] bg-accent-soft px-1 text-[9px] font-bold text-accent"
    >
      {letter}
    </span>
  )
}

/** The Ninefold mark: a 3×3 grid with the centre lit. */
export function BrandMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  const gap = Math.max(1.5, size / 14)
  return (
    <span aria-hidden="true" className={`inline-grid shrink-0 grid-cols-3 ${className}`} style={{ width: size, height: size, gap }}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={i === 4 ? 'bg-accent' : 'bg-[var(--faint)] opacity-60'} style={{ borderRadius: size / 10 }} />
      ))}
    </span>
  )
}
