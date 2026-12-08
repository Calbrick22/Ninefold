/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// GitHub Pages serves this project from /ninefold/. The deploy workflow passes the
// exact path reported by actions/configure-pages, so a differently-cased repo name works too.
// The Android/iOS app (NATIVE=1) serves from the root and gets updates from the store, so
// it skips the service worker.
const native = process.env.NATIVE === '1'
const rawBase = native ? '/' : process.env.BASE_PATH || '/ninefold/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: native,
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Ninefold — Mandala habit chart',
        short_name: 'Ninefold',
        description: 'A Harada Method Mandala Chart habit tracker. One goal, eight targets, sixty-four habits.',
        start_url: base,
        scope: base,
        id: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#070816',
        theme_color: '#070816',
        icons: [
          { src: 'icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        // Latin subsets are precached; other scripts load on demand if ever needed.
        globIgnores: ['**/inter-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'data', test: /node_modules[\\/](dexie|dexie-react-hooks|date-fns)[\\/]/ },
            { name: 'sync', test: /node_modules[\\/](dexie-cloud-addon|dexie-cloud-common|rxjs|tslib)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
