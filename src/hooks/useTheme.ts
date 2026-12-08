import { useEffect } from 'react'
import type { ThemeMode } from '../db/types'
import { setNativeBarsDark } from '../lib/native'

const THEME_COLORS = { dark: '#070816', light: '#ece8f6' }

/** Applies the theme class and the browser/OS theme colour. */
export function useApplyTheme(mode: ThemeMode) {
  useEffect(() => {
    localStorage.setItem('ninefold-theme', mode)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light)
      setNativeBarsDark(dark)
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
}
