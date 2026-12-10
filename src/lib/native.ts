import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { LocalNotifications } from '@capacitor/local-notifications'
import { addDaysKey } from './dates'
import { parentRoute, runBackHandlers } from './back'
import type { DayKey } from '../db/types'

/** True inside the Android/iOS app (Capacitor), false on the web. */
export const isNative = Capacitor.isNativePlatform()

/** Status/navigation bar icons to match the app's theme (light icons on the dark theme). */
export function setNativeBarsDark(dark: boolean) {
  if (!isNative) return
  void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
}

/** Android back button: go back in the app, or leave it from the home screen. */
export function installNativeHandlers() {
  if (!isNative) return
  void App.addListener('backButton', () => {
    // Close an open sheet first, if any (they listen for Escape).
    if (document.querySelector('[role="dialog"]')) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      return
    }
    // Then screen state: a zoomed-in target, the 9×9 view, an onboarding step.
    if (runBackHandlers()) return
    // Then up a level, and from the chart, put the app in the background like other apps.
    const parent = parentRoute(location.hash)
    if (parent) location.replace(`#${parent}`)
    else void App.minimizeApp()
  })
}

export async function nativeNotificationPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  const p = await LocalNotifications.checkPermissions()
  return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt'
}

export async function requestNativeNotifications(): Promise<boolean> {
  const p = await LocalNotifications.requestPermissions()
  return p.display === 'granted'
}

const DAYS_AHEAD = 14
/** Stable numeric id per day, e.g. 20261207. */
const idFor = (day: DayKey) => Number(day.replaceAll('-', ''))

/**
 * Schedules the nightly reminder for the next two weeks, one notification per day, skipping
 * tonight if the check-in is already done. Re-run whenever the app opens or this changes,
 * so the window keeps rolling forward. Fires even when the app is closed.
 */
export async function scheduleNativeReminders(opts: { enabled: boolean; time: string; today: DayKey; doneToday: boolean }) {
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
  if (!opts.enabled || (await nativeNotificationPermission()) !== 'granted') return
  const [hh, mm] = opts.time.split(':').map(Number)
  const notifications = []
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = addDaysKey(opts.today, i)
    if (i === 0 && opts.doneToday) continue
    const [y, m, d] = day.split('-').map(Number)
    const at = new Date(y, m - 1, d, hh, mm, 0, 0)
    if (at.getTime() <= Date.now()) continue
    notifications.push({
      id: idFor(day),
      title: 'Ninefold',
      body: 'Time for tonight’s check-in. It takes under a minute.',
      schedule: { at, allowWhileIdle: true },
      extra: { route: '/checkin' },
    })
  }
  if (notifications.length) await LocalNotifications.schedule({ notifications })
}

/**
 * Saves a file from the app: writes it to the app's cache and opens the share sheet, so it
 * can go to Drive, Files, email… (the in-app web view can't download files).
 */
export async function shareFile(name: string, text: string, title: string) {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ title, files: [uri], dialogTitle: title })
}

/** Tapping a reminder opens the check-in. */
export function onNotificationTap(go: (route: string) => void) {
  if (!isNative) return
  void LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    const route = (e.notification.extra as { route?: string } | undefined)?.route
    if (route) go(route)
  })
}

// ── Home-screen widgets (Android) ───────────────────────────────────────

interface WidgetBridgePlugin {
  /** Saves the widgets' data (JSON) and redraws every Ninefold widget on the home screen. */
  update(options: { snapshot: string }): Promise<void>
}
const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')

export function updateWidgets(snapshot: string) {
  if (!isNative) return
  void WidgetBridge.update({ snapshot }).catch(() => {})
}

/** ninefold://checkin → /checkin, ninefold://chart → / */
export function routeOfLink(url: string): string | undefined {
  const m = /^ninefold:\/\/([a-z]+)/i.exec(url)
  if (!m) return undefined
  return m[1] === 'checkin' ? '/checkin' : m[1] === 'insights' ? '/insights' : '/'
}

/** Widgets open the app with a ninefold:// link; go to the screen it names. */
export function onDeepLink(go: (route: string) => void) {
  if (!isNative) return
  const handle = (url?: string) => {
    const route = url ? routeOfLink(url) : undefined
    if (route) go(route)
  }
  void App.addListener('appUrlOpen', (e) => handle(e.url))
  void App.getLaunchUrl().then((r) => handle(r?.url)).catch(() => {})
}
