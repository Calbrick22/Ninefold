/**
 * Red → amber → green scale for scores in [0, 1], in OKLCH so lightness stays even
 * across the hues. Colour is never the only signal: callers always show the % too.
 */
const STOPS = [
  { at: 0, h: 25, c: 0.19 }, // red
  { at: 0.5, h: 75, c: 0.16 }, // amber
  { at: 1, h: 150, c: 0.17 }, // green
]

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

export function scoreHueChroma(score: number): { h: number; c: number } {
  const s = Math.min(1, Math.max(0, score))
  const i = s <= 0.5 ? 0 : 1
  const a = STOPS[i]
  const b = STOPS[i + 1]
  const t = (s - a.at) / (b.at - a.at)
  return { h: lerp(a.h, b.h, t), c: lerp(a.c, b.c, t) }
}

/** Solid scale colour. Lightness 0.68 reads on both the dark and light glass. */
export function scoreColor(score: number, alpha = 1, lightness = 0.68): string {
  const { h, c } = scoreHueChroma(score)
  return `oklch(${lightness} ${c.toFixed(3)} ${h.toFixed(1)} / ${alpha})`
}

export function pct(score: number | null | undefined): string {
  return score === null || score === undefined ? '—' : `${Math.round(score * 100)}%`
}

/** Theme-aware tint (lightness/alpha come from CSS variables set per theme). */
export function scoreTint(score: number, alphaVar: '--tint-a1' | '--tint-a2', lightnessVar = '--tint-l'): string {
  const { h, c } = scoreHueChroma(score)
  return `oklch(var(${lightnessVar}) ${c.toFixed(3)} ${h.toFixed(1)} / var(${alphaVar}))`
}
