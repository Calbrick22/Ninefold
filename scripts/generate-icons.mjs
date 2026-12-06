// Generates Ninefold's app icons (3×3 grid motif) from an SVG template using sharp.
// Run with: npm run icons
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(root, 'public/icons')
mkdirSync(out, { recursive: true })

/**
 * @param {number} size  canvas size
 * @param {number} inset fraction of the canvas kept as padding around the grid
 * @param {boolean} rounded whether the background is a rounded square (false for full-bleed)
 */
function svg(size, inset, rounded) {
  const pad = size * inset
  const gridSize = size - pad * 2
  const gap = gridSize * 0.07
  const cell = (gridSize - gap * 2) / 3
  const r = cell * 0.24
  const cells = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = pad + col * (cell + gap)
      const y = pad + row * (cell + gap)
      const centre = row === 1 && col === 1
      cells.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${r}" fill="${centre ? 'url(#c)' : 'url(#g)'}" ${
          centre ? '' : 'stroke="rgba(255,255,255,0.35)" stroke-width="' + size * 0.004 + '"'
        }/>`,
      )
    }
  }
  const bgR = rounded ? size * 0.22 : 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1b1f4b"/><stop offset="0.6" stop-color="#0c0e26"/><stop offset="1" stop-color="#05060f"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#2dd4bf" stop-opacity="0.35"/><stop offset="1" stop-color="#2dd4bf" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.08"/>
    </linearGradient>
    <linearGradient id="c" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#8b5cf6"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${bgR}" fill="url(#bg)"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.42}" fill="url(#glow)"/>
  ${cells.join('\n  ')}
</svg>`
}

const targets = [
  { file: 'pwa-192.png', size: 192, inset: 0.2, rounded: true },
  { file: 'pwa-512.png', size: 512, inset: 0.2, rounded: true },
  // Maskable: full-bleed background, artwork inside the 80% safe zone.
  { file: 'maskable-512.png', size: 512, inset: 0.26, rounded: false },
  // iOS adds its own rounded mask, so keep it full-bleed.
  { file: 'apple-touch-icon.png', size: 180, inset: 0.2, rounded: false },
  { file: 'favicon-32.png', size: 32, inset: 0.12, rounded: true },
]

for (const t of targets) {
  await sharp(Buffer.from(svg(t.size, t.inset, t.rounded))).png().toFile(resolve(out, t.file))
  console.log('wrote', t.file)
}
writeFileSync(resolve(root, 'public/favicon.svg'), svg(64, 0.14, true))
console.log('wrote favicon.svg')
