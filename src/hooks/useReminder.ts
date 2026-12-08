import { useEffect } from 'react'
import { updateSettings } from '../db/actions'
import type { AppData } from './useAppData'
import { notificationsSupported } from '../lib/platform'
import { isNative, scheduleNativeReminders } from '../lib/native'

/**
 * Local daily reminder. Ninefold has no server, so there is no push: the reminder is
 * shown by the service worker at the chosen time while the app is open or suspended
 * in the background, and skipped if tonight's check-in is already done.
 */
export function useReminder({ settings, today, notes }: Pick<AppData, 'settings' | 'today' | 'notes'>) {
  const done = !!notes.find((n) => n.date === today)?.doneAt
  // In the Android/iOS app: real scheduled notifications that fire even when it's closed.
  useEffect(() => {
    if (!isNative) return
    void scheduleNativeReminders({ enabled: settings.reminderEnabled, time: settings.reminderTime, today, doneToday: done }).catch(() => {})
  }, [settings.reminderEnabled, settings.reminderTime, today, done])
  useEffect(() => {
    if (isNative) return
    if (!settings.reminderEnabled || !notificationsSupported() || Notification.permission !== 'granted') return
    if (done || settings.lastReminderOn === today) return
    const [hh, mm] = settings.reminderTime.split(':').map(Number)
    const at = new Date()
    at.setHours(hh, mm, 0, 0)
    const delay = at.getTime() - Date.now()
    // Only fire for times still ahead (or within the last 30 minutes, e.g. app just reopened).
    if (delay < -30 * 60_000) return
    const id = window.setTimeout(async () => {
      try {
        const reg = await navigator.serviceWorker.ready
        await reg.showNotification('Ninefold', {
          body: 'Time for tonight’s check-in. It takes under a minute.',
          icon: `${import.meta.env.BASE_URL}icons/pwa-192.png`,
          badge: `${import.meta.env.BASE_URL}icons/favicon-32.png`,
          tag: 'ninefold-reminder',
        })
        await updateSettings({ lastReminderOn: today })
      } catch {
        /* notifications unavailable */
      }
    }, Math.max(0, delay))
    return () => window.clearTimeout(id)
  }, [settings.reminderEnabled, settings.reminderTime, settings.lastReminderOn, today, done])
}
