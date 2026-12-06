import type { CSSProperties } from 'react'

/**
 * Glass lit in a target's colour: a translucent gradient of the colour over the
 * background, a colour-tinted hairline border and a soft inner highlight.
 * Strengths come from CSS variables so light and dark themes each look right.
 */
export function hueGlass(color?: string, strong = false): CSSProperties {
  if (!color) {
    return {
      background: 'var(--glass)',
      border: '1px solid var(--glass-border)',
      boxShadow: 'inset 0 1px 0 var(--glass-highlight)',
    }
  }
  const mix = (pct: string) => `color-mix(in oklab, ${color} ${pct}, transparent)`
  return {
    background: `radial-gradient(120% 90% at 15% 0%, ${mix(strong ? 'calc(var(--hue-a1) + 8%)' : 'var(--hue-a1)')}, ${mix('var(--hue-a2)')} 70%)`,
    border: `1px solid ${mix('var(--hue-border)')}`,
    boxShadow: `inset 0 1px 0 var(--glass-highlight), 0 10px 30px -18px ${mix('var(--hue-glow)')}`,
  }
}

/** The target colour itself, or the app accent when none is set. */
export function hueOrAccent(color?: string): string {
  return color ?? 'var(--accent)'
}
