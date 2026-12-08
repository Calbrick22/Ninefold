import { useEffect, useMemo, useState } from 'react'
import { useObservable } from 'dexie-react-hooks'
import { formatDistanceToNow } from 'date-fns'
import type { DXCAlert, DXCInputField, DXCUserInteraction, SyncState, UserLogin } from 'dexie-cloud-addon'
import { CLOUD_URL, db, setSyncUrl, syncEnabled, syncUrl } from '../db/db'
import { getSettings, resetAll, updateSettings } from '../db/actions'
import { Sheet } from './Sheet'
import { Button } from './ui'
import { DiagnosticDetails, runDiagnostics, type DiagnosticReport } from './Diagnostics'

/** Set before the reload that turns accounts on, so sign-in starts straight after ('create' | 'signin'). */
const LOGIN_AFTER_RELOAD = 'ninefold-sync-login'
/** Which sign-in copy to show: creating an account or signing back in. */
const AUTH_MODE = 'ninefold-auth-mode'
/** Set when signing in on a fresh device: once the chart arrives, skip the rest of onboarding. */
const JOINING = 'ninefold-sync-joining'

export type AuthMode = 'create' | 'signin'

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

async function signIn() {
  try {
    await db.cloud.login()
  } catch {
    // Cancelled, or shown to the user in the sign-in sheet already.
  }
}

/**
 * Create an account or sign in. The account service is attached when the database opens,
 * so the first time on a device this saves the choice and reloads, then asks for the email.
 */
export function startAccount(mode: AuthMode, opts: { joining?: boolean } = {}) {
  sessionStorage.setItem(AUTH_MODE, mode)
  if (opts.joining) sessionStorage.setItem(JOINING, '1')
  if (syncEnabled && syncUrl()) return void signIn()
  setSyncUrl(CLOUD_URL)
  sessionStorage.setItem(LOGIN_AFTER_RELOAD, mode)
  location.reload()
}

/** Stops syncing on this device but keeps its data (used when the first sync is stuck). */
export function turnOffSync() {
  setSyncUrl(undefined)
  location.reload()
}

/**
 * Signs out: this device's copy of the chart is removed (it's safe in the account) and
 * Ninefold starts fresh here. If changes haven't synced yet, Dexie asks first (in our sheet).
 */
export async function signOut(): Promise<boolean> {
  try {
    await Promise.race([
      db.cloud.logout(),
      // Logging out finishes with a sync; don't hang on it when offline. The data is already cleared.
      new Promise((r) => setTimeout(r, 8000)),
    ])
  } catch {
    return false // Cancelled at the "unsynced changes" warning.
  }
  setSyncUrl(undefined)
  sessionStorage.clear()
  location.hash = '#/'
  location.reload()
  return true
}

export function syncStatusText(s: SyncInfo): string {
  if (!s.enabled || !s.signedIn) return 'Not signed in. Your chart lives only on this device.'
  const st = s.state
  if (st?.license === 'expired' || st?.license === 'deactivated') return 'The sync service licence has expired.'
  if (st?.phase === 'error') return `Sync problem: ${st.error?.message ?? 'unknown error'}. It will retry.`
  if (st?.phase === 'offline' || st?.status === 'offline') return 'Offline. Changes will sync when you reconnect.'
  if (st?.phase === 'pushing' || st?.phase === 'pulling' || st?.phase === 'initial' || st?.status === 'connecting') return 'Syncing…'
  if (s.lastSynced) return `Up to date · synced ${formatDistanceToNow(s.lastSynced, { addSuffix: true })}`
  return 'Up to date'
}

/**
 * Deletes the account's chart and history from the server and every device, then signs out.
 * Needs a connection, so the deletion actually reaches the account before signing out.
 */
export async function deleteAccount(): Promise<'done' | 'offline' | 'pending'> {
  if (!navigator.onLine) return 'offline'
  await resetAll()
  try {
    await Promise.race([
      db.cloud.sync({ purpose: 'push', wait: true }),
      new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15000)),
    ])
  } catch {
    return 'pending'
  }
  await signOut()
  return 'done'
}

// ── Global pieces: the sign-in sheet and post-sync housekeeping ─────────

/** Mounted once at the app root. Shows the email / code prompts and finishes joining. */
export function SyncAgent() {
  const interaction = useObservable(db.cloud.userInteraction)

  useEffect(() => {
    if (!syncEnabled) return
    if (sessionStorage.getItem(LOGIN_AFTER_RELOAD)) {
      sessionStorage.setItem(AUTH_MODE, sessionStorage.getItem(LOGIN_AFTER_RELOAD)!)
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

const COPY: Record<AuthMode, Record<string, { title: string; hint: string; submit: string }>> = {
  create: {
    email: {
      title: 'Create your account',
      hint: 'Your chart is backed up and stays in step on your phone, tablet and computer. No password: we email you a code each time you sign in.',
      submit: 'Continue',
    },
    otp: { title: 'Check your email', hint: 'Enter the code we sent to finish creating your account.', submit: 'Create account' },
  },
  signin: {
    email: {
      title: 'Welcome back',
      hint: 'Sign in with the email you used for your Ninefold account. We’ll send you a one-time code.',
      submit: 'Send code',
    },
    otp: { title: 'Check your email', hint: 'Enter the code we sent to sign in.', submit: 'Sign in' },
  },
}

const LOGOUT_COPY = {
  title: 'Some changes haven’t synced',
  hint: 'This device has changes that haven’t reached your account yet, usually because it’s offline. Signing out now loses them.',
  submit: 'Sign out anyway',
}

function SignInSheet({ interaction }: { interaction?: DXCUserInteraction }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const fields = useMemo(() => Object.entries((interaction?.fields ?? {}) as Record<string, DXCInputField>), [interaction])
  useEffect(() => setValues({}), [interaction])

  if (!interaction) return <Sheet open={false} onClose={() => {}} children={null} />
  const mode = (sessionStorage.getItem(AUTH_MODE) as AuthMode | null) ?? 'signin'
  const logout = interaction.type === 'logout-confirmation'
  const copy = logout ? LOGOUT_COPY : COPY[mode][interaction.type]
  const submit = () => interaction.onSubmit(values)
  const cancel = () => {
    interaction.onCancel()
    // Backing out of creating an account or signing in leaves this device as it was: local only.
    if (!logout && !db.cloud.currentUser.value?.isLoggedIn) setSyncUrl(undefined)
  }

  return (
    <Sheet open onClose={cancel} title={copy?.title ?? interaction.title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {copy && <p className="text-[14px] leading-relaxed text-muted">{copy.hint}</p>}
        {interaction.alerts
          .filter((a) => !(copy && ((a.type === 'info' && a.messageCode === 'OTP_SENT') || a.messageCode === 'LOGOUT_CONFIRMATION')))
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
                placeholder={isEmail ? 'you@example.com' : (f.placeholder ?? '')}
                value={values[name] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                autoFocus={i === 0}
                required
              />
            </label>
          )
        })}
        <Button type="submit" variant={logout ? 'danger' : 'primary'}>
          {copy?.submit ?? interaction.submitLabel}
        </Button>
        {interaction.cancelLabel && (
          <Button type="button" variant="subtle" onClick={cancel}>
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
      {syncEnabled && <p className="mt-3 text-xs text-faint">You can reconnect in Settings → Account.</p>}
      <Diagnostics />
    </div>
  )
}

/** Technical details to send when something's stuck: version, browser, storage checks, recent errors. */
function Diagnostics() {
  const [open, setOpen] = useState(false)
  const [report, setReport] = useState<DiagnosticReport | null>(null)
  useEffect(() => {
    if (open && !report) void runDiagnostics().then(setReport)
  }, [open, report])
  return (
    <div className="mt-3 text-left">
      <button className="min-h-10 w-full text-center text-xs font-medium text-muted underline" onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide details' : 'Show details'}
      </button>
      {open && (report ? <><p className="mt-2 text-[13px] text-muted">{report.verdict}</p><DiagnosticDetails text={report.text} /></> : <p className="mt-2 text-center text-xs text-muted">Checking…</p>)}
    </div>
  )
}
