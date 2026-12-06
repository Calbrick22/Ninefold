import { motion } from 'framer-motion'
import { scoreColor } from '../lib/color'

/** Animated circular progress; colour follows the red→green scale. */
export function ProgressRing({
  value,
  size = 100,
  stroke = 6,
  className = '',
}: {
  value: number | null
  size?: number
  stroke?: number
  className?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = value ?? 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hairline)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={value === null ? 'var(--faint)' : scoreColor(v)}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - v) }}
        transition={{ type: 'spring', stiffness: 60, damping: 18, delay: 0.15 }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  )
}
