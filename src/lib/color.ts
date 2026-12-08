/**
 * Red → amber → green scale for scores in [0, 1], in OKLCH so lightness stays even
 * across the hues. Colour is never the only signal: callers always show the % too.
 */
const STOPS = [
  { at: 0, h: 22, c: 0.17 }, // coral red
  { at: 0.45, h: 50, c: 0.16 }, // orange
  { at: 0.58, h: 72, c: 0.16 }, // gold
  { at: 0.7, h: 142, c: 0.16 }, // green: passes quickly through the yellow-greens, which read as olive
  { at: 1, h: 165, c: 0.15 }, // emerald
]

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

export function scoreHueChroma(score: number): { h: number; c: number; dl: number } {
  const s = Math.min(1, Math.max(0, score))
  let i = 0
  while (i < STOPS.length - 2 && s > STOPS[i + 1].at) i++
  const a = STOPS[i]
  const b = STOPS[i + 1]
  const t = (s - a.at) / (b.at - a.at)
  const h = lerp(a.h, b.h, t)
  // Lift the gold-to-green stretch a little so it stays bright rather than muddy.
  const dl = 0.07 * Math.exp(-(((h - 100) / 28) ** 2))
  return { h, c: lerp(a.c, b.c, t), dl }
}

/** Solid scale colour. Lightness 0.68 reads on both the dark and light glass. */
export function scoreColor(score: number, alpha = 1, lightness = 0.68): string {
  const { h, c, dl } = scoreHueChroma(score)
  return `oklch(${Math.min(0.92, lightness + dl).toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)} / ${alpha})`
}

export function pct(score: number | null | undefined): string {
  return score === null || score === undefined ? '—' : `${Math.round(score * 100)}%`
}

/** Theme-aware tint (lightness/alpha come from CSS variables set per theme). */
export function scoreTint(score: number, alphaVar: '--tint-a1' | '--tint-a2', lightnessVar = '--tint-l'): string {
  const { h, c, dl } = scoreHueChroma(score)
  return `oklch(calc(var(${lightnessVar}) + ${dl.toFixed(3)}) ${c.toFixed(3)} ${h.toFixed(1)} / var(${alphaVar}))`
}
