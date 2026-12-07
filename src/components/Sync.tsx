import { useEffect, useMemo, useState } from 'react'
import { useObservable } from 'dexie-react-hooks'
import { formatDistanceToNow } from 'date-fns'
import type { DXCAlert, DXCInputField, DXCUserInteraction, SyncState, UserLogin } from 'dexie-cloud-addon'
import { db, normaliseSyncUrl, savedSyncUrl, setSyncUrl, syncEnabled, syncUrl } from '../db/db'
import { getSettings, updateSettings } from '../db/actions'
import { Sheet } from './Sheet'
import { Button } from './ui'
import { recentLog } from '../lib/diagnostics'

/** Set before the reload that turns sync on, so sign-in starts straight after. */
const LOGIN_AFTER_RELOAD = 'ninefold-sync-login'
/** Set when sync was started from onboarding: once data arrives, skip the rest of onboarding. */
const JOINING = 'ninefold-sync-joining'

export interface SyncInfo {
  enabled: boolean
  url?: string
  user?: UserLogin
  state?: SyncState
  signedIn: boolean
  lastSynced?: Date
}

export function useSync(): SyncInfo {
  const user = useObservable(db.cloud.currentUser)
  const state = useObservable(db.cloud.syncState)
  const persisted = useObservable(db.cloud.persistedSyncState)
  return {
    enabled: syncEnabled,
    url: syncUrl(),
    user,
    state,
    signedIn: !!user?.isLoggedIn,
    lastSynced: persisted?.timestamp ? new Date(persisted.timestamp) : undefined,
  }
}

/** Remember that this device is joining an existing chart, so onboarding ends once it arrives. */
export function markJoining() {
  sessionStorage.setItem(JOINING, '1')
}

export async function signIn() {
  try {
    await db.cloud.login()
  } catch {
    // Cancelled, or shown to the user in the sign-in sheet already.
  }
}

/** Saves the sync address and reloads so the database starts with sync attached. */
export function turnOnSync(url: string, opts: { fromOnboarding?: boolean } = {}) {
  setSyncUrl(url)
  sessionStorage.setItem(LOGIN_AFTER_RELOAD, '1')
  if (opts.fromOnboarding) sessionStorage.setItem(JOINING, '1')
  location.reload()
}

/** Stops syncing on this device. The data already here stays. */
export function turnOffSync() {
  setSyncUrl(undefined)
  location.reload()
}

export function syncStatusText(s: SyncInfo): string {
  if (!s.enabled) return 'Off. Your data lives only on this device.'
  if (!s.signedIn) return 'Not signed in on this device yet.'
  const st = s.state
  if (st?.license === 'expired' || st?.license === 'deactivated') return 'The sync service licence has expired.'
  if (st?.phase === 'error') return `Sync problem: ${st.error?.message ?? 'unknown error'}. It will retry.`
  if (st?.phase === 'offline' || st?.status === 'offline') return 'Offline. Changes will sync when you reconnect.'
  if (st?.phase === 'pushing' || st?.phase === 'pulling' || st?.phase === 'initial' || st?.status === 'connecting') return 'Syncing…'
  if (s.lastSynced) return `Up to date · synced ${formatDistanceToNow(s.lastSynced, { addSuffix: true })}`
  return 'Up to date'
}

// ── Global pieces: the sign-in sheet and post-sync housekeeping ─────────

/** Mounted once at the app root. Shows the email / code prompts and finishes joining. */
export function SyncAgent() {
  const interaction = useObservable(db.cloud.userInteraction)

  useEffect(() => {
    if (!syncEnabled) return
    if (sessionStorage.getItem(LOGIN_AFTER_RELOAD)) {
      sessionStorage.removeItem(LOGIN_AFTER_RELOAD)
      if (!db.cloud.currentUser.value?.isLoggedIn) void signIn()
    }
    // A device that joined from onboarding gets its chart from the cloud: skip the setup steps.
    const sub = db.cloud.events.syncComplete.subscribe(async () => {
      if (!sessionStorage.getItem(JOINING)) return
      const s = await getSettings()
      if (s.onboarded) return sessionStorage.removeItem(JOINING)
      if ((await db.goals.count()) > 0) {
        sessionStorage.removeItem(JOINING)
        await updateSettings({ onboarded: true })
      }
    })
    return () => sub.unsubscribe()
  }, [])

  return <SignInSheet interaction={interaction} />
}

function fillParams(a: DXCAlert): string {
  return a.message.replace(/\{(\w+)\}/g, (_, k: string) => a.messageParams?.[k] ?? '')
}

const COPY: Record<string, { title: string; hint: string; submit: string }> = {
  email: {
    title: 'Sign in to sync',
    hint: 'Use the same email on each device. We’ll send you a one-time code; there’s no password.',
    submit: 'Send code',
  },
  otp: { title: 'Enter your code', hint: 'Check your email for a code from Dexie Cloud.', submit: 'Sign in' },
}

function SignInSheet({ interaction }: { interaction?: DXCUserInteraction }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const fields = useMemo(() => Object.entries((interaction?.fields ?? {}) as Record<string, DXCInputField>), [interaction])
  useEffect(() => setValues({}), [interaction])

  if (!interaction) return <Sheet open={false} onClose={() => {}} children={null} />
  const copy = COPY[interaction.type]
  const submit = () => interaction.onSubmit(values)

  return (
    <Sheet open onClose={() => interaction.onCancel()} title={copy?.title ?? interaction.title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {copy && <p className="text-[14px] leading-relaxed text-muted">{copy.hint}</p>}
        {interaction.alerts
          .filter((a) => !(a.type === 'info' && a.messageCode === 'OTP_SENT' && copy))
          .map((a, i) => (
            <p
              key={i}
              className={`rounded-xl px-3 py-2 text-[13px] ${a.type === 'error' ? 'bg-[oklch(0.65_0.2_25/0.15)] text-[oklch(0.72_0.18_25)]' : 'bg-accent-soft text-accent'}`}
            >
              {fillParams(a)}
            </p>
          ))}
        {fields.map(([name, f], i) => {
          const isOtp = interaction.type === 'otp' || name === 'otp'
          const isEmail = interaction.type === 'email' || name === 'email'
          return (
            <label key={name}>
              {f.label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{f.label}</span>}
              <input
                className={`field ${isOtp ? 'tabular text-center text-xl tracking-[0.3em]' : ''}`}
                type={isEmail ? 'email' : f.type === 'password' ? 'password' : 'text'}
                inputMode={isOtp ? 'text' : isEmail ? 'email' : undefined}
                autoComplete={isOtp ? 'one-time-code' : isEmail ? 'email' : 'off'}
                autoCapitalize={isOtp || isEmail ? 'none' : undefined}
                placeholder={f.placeholder ?? (isEmail ? 'you@example.com' : '')}
                value={values[name] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                autoFocus={i === 0}
                required
              />
            </label>
          )
        })}
        <Button type="submit">{copy?.submit ?? interaction.submitLabel}</Button>
        {interaction.cancelLabel && (
          <Button type="button" variant="subtle" onClick={() => interaction.onCancel()}>
            {interaction.cancelLabel}
          </Button>
        )}
      </form>
    </Sheet>
  )
}

// ── First sync on start-up ──────────────────────────────────────────────

/**
 * While a signed-in device does its first full sync, the database waits for it before
 * showing anything. If that takes a while, explain, show progress, and offer a way out.
 */
export function FirstSyncNotice() {
  const [slow, setSlow] = useState(false)
  const state = useObservable(db.cloud.syncState)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [])
  if (!slow) return null
  const detail = !syncEnabled
    ? 'Opening your data is taking longer than usual.'
    : state?.phase === 'error'
      ? `Problem: ${state.error?.message ?? 'unknown error'}`
      : state?.phase === 'offline' || state?.status === 'offline'
        ? 'This device looks offline.'
        : state?.phase === 'pulling'
          ? 'Downloading your chart…'
          : state?.phase === 'pushing'
            ? 'Uploading changes…'
            : `Waiting for the sync server… (${state?.status ?? 'starting'})`
  return (
    <div className="glass-strong mx-auto mt-8 max-w-sm rounded-[24px] p-5 text-center">
      <p className="font-semibold">{syncEnabled ? 'Syncing your chart' : 'Still loading'}</p>
      <p className="mt-1 text-sm text-muted">{detail}</p>
      <div className="mt-4 flex flex-col gap-2">
        <Button variant="subtle" onClick={() => location.reload()}>
          Try again
        </Button>
        {syncEnabled && (
          <Button variant="ghost" onClick={() => turnOffSync()}>
            Use without sync for now
          </Button>
        )}
      </div>
      {syncEnabled && <p className="mt-3 text-xs text-faint">You can turn sync back on in Settings.</p>}
      <Diagnostics />
    </div>
  )
}

/** Technical details to send when something's stuck: version, browser, recent errors. */
function Diagnostics() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const log = recentLog()
  const text = [`Ninefold ${__APP_VERSION__}`, navigator.userAgent, `online: ${navigator.onLine}`, `locks: ${'locks' in navigator}`, ...log].join('\n')
  return (
    <div className="mt-3 text-left">
      <button className="min-h-10 w-full text-center text-xs font-medium text-muted underline" onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide details' : 'Show details'}
      </button>
      {open && (
        <>
          <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--hairline)] p-3 text-[11px] leading-snug">{text}</pre>
          <Button
            variant="subtle"
            className="mt-2 w-full !min-h-10 text-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text)
                setCopied(true)
              } catch {
                setCopied(false)
              }
            }}
          >
            {copied ? 'Copied' : 'Copy details'}
          </Button>
        </>
      )}
    </div>
  )
}

// ── Setting the sync address ────────────────────────────────────────────

export function SyncSetupSheet({ open, onClose, fromOnboarding }: { open: boolean; onClose: () => void; fromOnboarding?: boolean }) {
  const [value, setValue] = useState(() => (import.meta.env.VITE_SYNC_URL ? '' : (savedSyncUrl() ?? '')))
  const [error, setError] = useState('')
  const url = normaliseSyncUrl(value)
  const hasBuiltIn = !!import.meta.env.VITE_SYNC_URL

  return (
    <Sheet open={open} onClose={onClose} title="Sync across devices">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!url) return setError('That doesn’t look like a sync address, e.g. https://zabc123.dexie.cloud')
          turnOnSync(url, { fromOnboarding })
        }}
      >
        <p className="text-[14px] leading-relaxed text-muted">
          Sync keeps this device and your others up to date through your own Dexie Cloud database. Enter its address, then sign in
          with your email. {fromOnboarding ? 'Your chart will appear here once it has synced.' : 'What’s already on this device is kept and merged in.'}
        </p>
        {hasBuiltIn && (
          <Button
            type="button"
            onClick={() => {
              localStorage.removeItem('ninefold-sync-off')
              turnOnSync(import.meta.env.VITE_SYNC_URL!, { fromOnboarding })
            }}
          >
            Use the built-in sync address
          </Button>
        )}
        <label>
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Sync address</span>
          <input
            className="field"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError('')
            }}
            placeholder="https://zabc123.dexie.cloud"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus={!hasBuiltIn}
          />
        </label>
        {error && <p className="text-[13px] text-[oklch(0.72_0.18_25)]">{error}</p>}
        <Button type="submit" variant={hasBuiltIn ? 'subtle' : undefined} disabled={!value.trim()}>
          Turn on sync
        </Button>
      </form>
    </Sheet>
  )
}
