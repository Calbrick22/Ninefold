import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isNative, nativeNotificationPermission, requestNativeNotifications, shareFile } from '../lib/native'
import { format, formatDistanceToNow } from 'date-fns'
import { motion } from 'framer-motion'
import { useAppData } from '../hooks/useAppData'
import { useFeedback } from '../components/Feedback'
import { Button, Card, FreqBadge, PageHeader, Segmented } from '../components/ui'
import {
  deleteHabit,
  deleteTarget,
  exportData,
  importData,
  resetAll,
  restoreHabit,
  restoreTarget,
  updateSettings,
  validateBackup,
} from '../db/actions'
import type { ThemeMode } from '../db/types'
import { isIOS, isStandalone, notificationsSupported } from '../lib/platform'
import { buildReminderIcs } from '../lib/calendar'
import { TroubleshootSheet } from '../components/Diagnostics'
import { deleteAccount, signOut, startAccount, syncStatusText, useSync } from '../components/Sync'
import { CloudIcon } from '../components/Icons'
import { db } from '../db/db'

function Row({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[15px] font-medium">{title}</div>
          {hint && <div className="mt-0.5 text-[13px] leading-snug text-muted">{hint}</div>}
        </div>
        {children && <div className="shrink-0 whitespace-nowrap">{children}</div>}
      </div>
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-[var(--hairline)] border border-hairline'}`}
    >
      <motion.span
        className="absolute top-1 h-6 w-6 rounded-full bg-white shadow"
        animate={{ left: on ? 24 : 4 }}
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
      />
    </button>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">{title}</h2>
      <Card className="divide-y divide-[var(--hairline)] !py-4">{children}</Card>
    </section>
  )
}

const hourLabel = (h: number) => (h === 0 ? 'Midnight' : `${h}:00am`)

export function SettingsScreen() {
  const { settings, allTargets, allHabits } = useAppData()
  const sync = useSync()
  const [troubleshoot, setTroubleshoot] = useState(false)
  const { confirm, toast } = useFeedback()
  const fileRef = useRef<HTMLInputElement>(null)
  const [permission, setPermission] = useState<NotificationPermission | 'prompt'>(() =>
    isNative ? 'default' : notificationsSupported() ? Notification.permission : 'denied',
  )
  useEffect(() => {
    if (isNative) void nativeNotificationPermission().then((p) => setPermission(p === 'prompt' ? 'default' : p))
  }, [])

  const archivedTargets = allTargets.filter((t) => t.archived)
  const archivedHabits = allHabits.filter((h) => h.archived)
  const targetName = new Map(allTargets.map((t) => [t.id, t.title]))
  const iosBrowser = isIOS() && !isStandalone()
  const exportAge = settings.lastExportAt ? Date.now() - settings.lastExportAt : Infinity

  const toggleReminder = async (on: boolean) => {
    if (!on) return updateSettings({ reminderEnabled: false })
    if (isNative) {
      const ok = await requestNativeNotifications()
      setPermission(ok ? 'granted' : 'denied')
      if (!ok) return toast('Notifications are turned off for Ninefold. Turn them on in your phone’s Settings → Apps → Ninefold.')
      return updateSettings({ reminderEnabled: true })
    }
    if (!notificationsSupported()) return toast('Notifications are not supported here.')
    const p = await Notification.requestPermission()
    setPermission(p)
    if (p !== 'granted') return toast('Notifications were not allowed. You can change this in your browser settings.')
    await updateSettings({ reminderEnabled: true })
  }

  const addToCalendar = () => {
    const appUrl = `${location.origin}${import.meta.env.BASE_URL}#/checkin`
    const ics = buildReminderIcs(settings.reminderTime, appUrl)
    if (isIOS()) {
      // iOS Safari hands text/calendar data URLs straight to the Calendar import sheet.
      location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
      return
    }
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'ninefold-checkin.ics'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Open the downloaded file to add the reminder to your calendar')
  }

  const doExport = async () => {
    const data = await exportData()
    const name = `ninefold-backup-${format(new Date(), 'yyyy-MM-dd')}.json`
    if (isNative) {
      try {
        await shareFile(name, JSON.stringify(data, null, 2), 'Ninefold backup')
        await updateSettings({ lastExportAt: Date.now() })
      } catch (e) {
        // Closing the share sheet without choosing anything isn't an error worth showing.
        if (!/cancel/i.test(String(e))) toast('Could not export the backup.')
      }
      return
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    await updateSettings({ lastExportAt: Date.now() })
    toast('Backup downloaded')
  }

  const doImport = async (file: File) => {
    try {
      const backup = validateBackup(JSON.parse(await file.text()))
      const ok = await confirm({
        title: 'Restore this backup?',
        message: `This replaces everything currently in Ninefold with the backup from ${
          backup.exportedAt ? format(new Date(backup.exportedAt), 'd MMM yyyy, HH:mm') : 'an unknown date'
        } (${backup.habits.length} habits, ${backup.checkIns.length} check-ins).`,
        confirmLabel: 'Replace my data',
        danger: true,
      })
      if (!ok) return
      await importData(backup)
      toast('Backup restored')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const doReset = async () => {
    if (!(await confirm({ title: 'Reset all data?', message: sync.signedIn
            ? 'Your goal, targets, habits, check-ins and reflections will be erased from this device and every device it syncs with.'
            : 'Your goal, targets, habits, check-ins and reflections will be erased from this device.', confirmLabel: 'Continue', danger: true }))) return
    if (!(await confirm({ title: 'Are you absolutely sure?', message: 'This cannot be undone. Consider exporting a backup first.', confirmLabel: 'Erase everything', danger: true }))) return
    await resetAll()
    location.hash = '#/'
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader title="Settings" />
      <div className="flex flex-col gap-6">
        <Section title="Account">
          <AccountPanel />
        </Section>

        <Section title="Appearance">
          <div className="pb-1">
            <Segmented<ThemeMode>
              id="theme"
              value={settings.theme}
              onChange={(theme) => updateSettings({ theme })}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          </div>
        </Section>

        <Section title="Nightly reminder">
          <Row title="Remind me at" hint="When you'd like to do your check-in each night.">
            <input
              type="time"
              aria-label="Reminder time"
              className="field !w-auto !py-2"
              value={settings.reminderTime}
              onChange={(e) => e.target.value && updateSettings({ reminderTime: e.target.value, lastReminderOn: undefined })}
            />
          </Row>
          {!isNative && (
          <Row
            title="Add to my calendar"
            hint="The most reliable option: a repeating daily event with an alert at this time. It fires even when Ninefold is closed, and tapping it brings you back here."
          >
            <Button variant="subtle" className="!min-h-10 shrink-0 !px-4 text-sm" onClick={addToCalendar}>
              Add
            </Button>
          </Row>
          )}
          <Row
            title={isNative ? 'Notifications' : 'App notifications'}
            hint={
              isNative
                ? permission === 'denied'
                  ? 'Notifications are turned off for Ninefold. Turn them on in your phone’s Settings → Apps → Ninefold.'
                  : 'A reminder at this time each night, even when Ninefold is closed. Skipped if you have already checked in.'
                : iosBrowser
                ? 'On iPhone, notifications need Ninefold installed: tap Share → Add to Home Screen, open it from there, then turn this on.'
                : !notificationsSupported()
                  ? 'This browser does not support notifications. Use the calendar option instead.'
                  : permission === 'denied'
                    ? 'Notifications are blocked for this site. Allow them in your browser settings, or use the calendar option.'
                    : 'Ninefold has no server, so this only fires while the app is open or still running in the background. Skipped if you have already checked in.'
            }
          >
            <Toggle label="App notifications" on={settings.reminderEnabled && permission === 'granted'} onChange={toggleReminder} />
          </Row>
        </Section>

        <TroubleshootSheet open={troubleshoot} onClose={() => setTroubleshoot(false)} />

        <Section title="Your data">
          <Row
            title="Backup"
            hint={
              settings.lastExportAt
                ? `Last exported ${formatDistanceToNow(settings.lastExportAt, { addSuffix: true })}.`
                : sync.signedIn
                  ? 'Never exported. Synced to your other devices, but a backup file still protects against mistakes.'
                  : 'Never exported. Your data lives only on this device.'
            }
          />
          {iosBrowser && (
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-[13px] text-accent">
              You're using Ninefold in Safari. If you also add it to your Home Screen, the app icon keeps its own separate data: use one or
              the other. Private Browsing tabs lose everything when closed.
            </p>
          )}
          {exportAge > 30 * 864e5 && allHabits.length > 0 && (
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-[13px] text-accent">
              It has been a while. A quick export keeps your history safe if you lose or reset this device.
            </p>
          )}
          <div className="flex gap-3 pt-3.5">
            <Button className="flex-1" onClick={doExport}>
              Export JSON
            </Button>
            <Button variant="subtle" className="flex-1" onClick={() => fileRef.current?.click()}>
              Import
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])}
            />
          </div>
        </Section>

        <Section title="Archived">
          {archivedTargets.length === 0 && archivedHabits.length === 0 ? (
            <p className="text-sm text-muted">Nothing archived. Archived targets and habits keep their history and can be restored here.</p>
          ) : (
            <>
              {archivedTargets.map((t) => (
                <ArchivedRow
                  key={t.id}
                  title={t.title}
                  meta="Target · with its habits"
                  onRestore={() => restoreTarget(t.id).then(() => toast('Target restored'), (e: Error) => toast(e.message))}
                  onDelete={async () => {
                    if (await confirm({ title: `Delete “${t.title}” forever?`, message: 'The target, its habits and all their history will be permanently deleted.', confirmLabel: 'Delete', danger: true }))
                      await deleteTarget(t.id)
                  }}
                />
              ))}
              {archivedHabits.map((h) => (
                <ArchivedRow
                  key={h.id}
                  title={h.title}
                  meta={
                    <span className="flex items-center gap-1.5">
                      <FreqBadge frequency={h.frequency} /> {targetName.get(h.targetId) ?? 'Unknown target'}
                    </span>
                  }
                  onRestore={() => restoreHabit(h.id).then(() => toast('Habit restored'), (e: Error) => toast(e.message))}
                  onDelete={async () => {
                    if (await confirm({ title: `Delete “${h.title}” forever?`, message: 'The habit and all of its check-ins will be permanently deleted.', confirmLabel: 'Delete', danger: true }))
                      await deleteHabit(h.id)
                  }}
                />
              ))}
            </>
          )}
        </Section>

        <Section title="Advanced">
          <Row
            title="New day starts at"
            hint="Ticks made after midnight but before this time count towards the previous night, so a 1am check-in still lands on the right day. Most people never need to change this."
          >
            <select
              className="field !w-auto !py-2"
              aria-label="New day starts at"
              value={settings.dayCutoffHour}
              onChange={(e) => updateSettings({ dayCutoffHour: Number(e.target.value) })}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {hourLabel(h)}
                </option>
              ))}
            </select>
          </Row>
        </Section>

        <Section title="About">
          <Row title="Ninefold" hint={`Version ${__APP_VERSION__}. A Mandala Chart habit tracker based on the Harada Method. No tracking. ${sync.signedIn ? 'Your data is kept on your devices and in your account, and is never sold or shared.' : 'Without an account, everything stays on this device.'}`} />
          <Row title="Privacy policy" hint="What's stored, where, and how to delete it.">
            <Button
              variant="subtle"
              className="!min-h-10 !px-4 text-sm"
              onClick={() => window.open('https://calbrick22.github.io/ninefold/privacy.html', '_blank', 'noopener')}
            >
              Read
            </Button>
          </Row>
          <Row title="Troubleshooting" hint="Check this device can save your data, and get details to send if something's wrong.">
            <Button variant="subtle" className="!min-h-10 !px-4 text-sm" onClick={() => setTroubleshoot(true)}>
              Check
            </Button>
          </Row>
          <Row title="Show the introduction again">
            <Button variant="subtle" className="!min-h-10 !px-4 text-sm" onClick={() => updateSettings({ onboarded: false })}>
              Show
            </Button>
          </Row>
        </Section>

        <Section title="Danger zone">
          <Row title="Reset all data" hint={sync.signedIn ? 'Erase everything, on all synced devices.' : 'Erase everything on this device.'}>
            <Button variant="danger" className="!min-h-10 !px-4 text-sm" onClick={doReset}>
              Reset
            </Button>
          </Row>
        </Section>
      </div>
    </div>
  )
}

function AccountPanel() {
  const sync = useSync()
  const { confirm, toast } = useFeedback()
  const email = sync.user?.email ?? sync.user?.userId ?? ''

  if (!sync.signedIn)
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <CloudIcon size={24} />
          </div>
          <div>
            <div className="text-[15px] font-semibold">Back up and sync with a free account</div>
            <div className="mt-0.5 text-[13px] leading-snug text-muted">
              Keep your chart safe and use it on your phone, tablet and computer. What's on this device comes with you.
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <Button className="flex-1" onClick={() => startAccount('create')}>
            Create account
          </Button>
          <Button variant="subtle" className="flex-1" onClick={() => startAccount('signin')}>
            Sign in
          </Button>
        </div>
      </div>
    )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-lg font-semibold uppercase text-on-accent">
          {email.charAt(0) || '?'}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold">{email}</div>
          <div className="mt-0.5 text-[13px] leading-snug text-muted">{syncStatusText(sync)}</div>
        </div>
      </div>
      <div className="flex gap-3">
        <Button variant="subtle" className="flex-1" onClick={() => void db.cloud.sync({ purpose: 'pull', wait: false })}>
          Sync now
        </Button>
        <Button
          variant="subtle"
          className="flex-1"
          onClick={async () => {
            if (
              await confirm({
                title: 'Sign out?',
                message: 'Your chart stays safe in your account, and is removed from this device. Sign in again to bring it back.',
                confirmLabel: 'Sign out',
              })
            )
              await signOut()
          }}
        >
          Sign out
        </Button>
      </div>
      <button
        className="min-h-10 self-start text-[13px] font-medium text-[oklch(0.62_0.2_25)]"
        onClick={async () => {
          if (!(await confirm({ title: 'Delete your account?', message: 'Your goal, targets, habits, check-ins and reflections will be permanently deleted from your account and every device signed in to it. Export a backup first if you might want them.', confirmLabel: 'Continue', danger: true }))) return
          if (!(await confirm({ title: 'Delete everything for good?', message: 'This cannot be undone.', confirmLabel: 'Delete account', danger: true }))) return
          const r = await deleteAccount()
          if (r === 'offline') toast('You’re offline. Connect to the internet and try again.')
          if (r === 'pending') toast('Deleted from this device. It will be removed from your account when it next connects; then delete again to sign out.')
        }}
      >
        Delete account
      </button>
    </div>
  )
}

function ArchivedRow({ title, meta, onRestore, onDelete }: { title: string; meta: ReactNode; onRestore: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{title}</div>
        <div className="text-xs text-muted">{meta}</div>
      </div>
      <button onClick={onRestore} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-accent">
        Restore
      </button>
      <button onClick={onDelete} className="min-h-11 rounded-xl px-3 text-sm font-medium text-[oklch(0.62_0.2_25)]">
        Delete
      </button>
    </div>
  )
}
