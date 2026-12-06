import { motion } from 'framer-motion'
import { scoreColor } from '../lib/color'

interface Ring {
  value: number | null
  /** Fixed colour; when omitted the ring follows the red→green score scale. */
  color?: string
  label: string
}

/**
 * Concentric activity rings (outermost first), Apple Watch style.
 * Empty rings show just their track so "no data" is still visible.
 */
export function Rings({ rings, size = 44, stroke = 5, gap = 2, className = '' }: { rings: Ring[]; size?: number; stroke?: number; gap?: number; className?: string }) {
  const c = size / 2
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      role="img"
      aria-label={rings.map((r) => `${r.label} ${r.value === null ? 'no data' : Math.round(r.value * 100) + '%'}`).join(', ')}
    >
      {rings.map((r, i) => {
        const radius = c - stroke / 2 - i * (stroke + gap)
        if (radius <= stroke / 2) return null
        const len = 2 * Math.PI * radius
        const v = Math.min(1, Math.max(0, r.value ?? 0))
        const color = r.color ?? (r.value === null ? 'transparent' : scoreColor(v))
        return (
          <g key={i} transform={`rotate(-90 ${c} ${c})`}>
            <circle cx={c} cy={c} r={radius} fill="none" stroke={color === 'transparent' ? 'var(--hairline)' : color} strokeOpacity={color === 'transparent' ? 1 : 0.2} strokeWidth={stroke} />
            {r.value !== null && (
              <motion.circle
                cx={c}
                cy={c}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={len}
                initial={{ strokeDashoffset: len }}
                animate={{ strokeDashoffset: len * (1 - v) }}
                transition={{ type: 'spring', stiffness: 70, damping: 18, delay: 0.1 + i * 0.08 }}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
