import { useEffect, useState } from 'react'
import { db, syncEnabled } from '../db/db'
import { recentLog } from '../lib/diagnostics'
import { isIOS, isStandalone } from '../lib/platform'
import { Button } from './ui'
import { Sheet } from './Sheet'

export interface DiagnosticReport {
  /** One plain-English line about whether this device can keep data. */
  verdict: string
  ok: boolean
  text: string
}

async function tryIt<T>(fn: () => Promise<T> | T): Promise<T | Error> {
  try {
    return await fn()
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e))
  }
}

/** Opens a throwaway IndexedDB database, writes, reads back and deletes it. */
function indexedDbRoundTrip(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB not available'))
    const name = 'ninefold-storage-check'
    const req = indexedDB.open(name, 1)
    const timer = setTimeout(() => reject(new Error('timed out')), 4000)
    req.onupgradeneeded = () => req.result.createObjectStore('t')
    req.onerror = () => {
      clearTimeout(timer)
      reject(req.error ?? new Error('open failed'))
    }
    req.onsuccess = () => {
      const idb = req.result
      const tx = idb.transaction('t', 'readwrite')
      tx.objectStore('t').put('ok', 'k')
      tx.oncomplete = () => {
        const get = idb.transaction('t').objectStore('t').get('k')
        get.onsuccess = () => {
          clearTimeout(timer)
          idb.close()
          indexedDB.deleteDatabase(name)
          resolve(String(get.result))
        }
        get.onerror = () => reject(get.error)
      }
      tx.onerror = () => {
        clearTimeout(timer)
        reject(tx.error ?? new Error('write failed'))
      }
    }
  })
}

export async function runDiagnostics(opts: { includeCounts?: boolean } = {}): Promise<DiagnosticReport> {
  const installed = isStandalone()
  const idb = await tryIt(indexedDbRoundTrip)
  const ls = await tryIt(() => {
    localStorage.setItem('ninefold-check', '1')
    const v = localStorage.getItem('ninefold-check')
    localStorage.removeItem('ninefold-check')
    return v
  })
  const persisted = await tryIt(() => navigator.storage?.persisted?.() ?? Promise.resolve(undefined))
  const estimate = await tryIt(() => navigator.storage?.estimate?.() ?? Promise.resolve(undefined))
  const counts = opts.includeCounts
    ? await tryIt(async () => {
        const [g, t, h, c, d] = await Promise.all([db.goals.count(), db.targets.count(), db.habits.count(), db.checkIns.count(), db.days.count()])
        return `goal ${g}, targets ${t}, habits ${h}, check-ins ${c}, notes ${d}`
      })
    : undefined

  const idbOk = idb === 'ok'
  const lsOk = ls === '1'
  let verdict: string
  if (!idbOk || !lsOk) {
    verdict = isIOS()
      ? 'This iPhone is blocking website storage, so nothing can be saved. Check Settings → Apps → Safari: turn off “Block All Cookies”, and make sure you’re not in a Private Browsing tab.'
      : 'This browser is blocking website storage, so nothing can be saved. Check it isn’t a private/incognito window and that site data isn’t blocked.'
  } else if (isIOS() && !installed) {
    verdict =
      'Saving works here, in Safari. Note that on iPhone the Home Screen app keeps its own, separate data: anything entered here won’t appear in the app icon, and vice versa. Pick one and stick with it (the Home Screen app is best). If this is a Private Browsing tab, the data is wiped when it closes.'
  } else {
    verdict = 'Saving works on this device.'
  }

  const fmt = (v: unknown) => (v instanceof Error ? `failed (${v.message})` : String(v))
  const est = estimate && !(estimate instanceof Error) ? `${Math.round((estimate.usage ?? 0) / 1024)} KB used` : fmt(estimate)
  const text = [
    `Ninefold ${__APP_VERSION__}`,
    navigator.userAgent,
    `mode: ${installed ? 'installed app' : 'browser tab'}`,
    `online: ${navigator.onLine}, sync: ${syncEnabled ? 'on' : 'off'}`,
    `IndexedDB test: ${fmt(idb)}`,
    `localStorage test: ${fmt(ls)}`,
    `cookies enabled: ${navigator.cookieEnabled}`,
    `persistent storage: ${fmt(persisted)}`,
    `storage: ${est}`,
    ...(counts !== undefined ? [`saved: ${fmt(counts)}`] : []),
    ...recentLog(),
  ].join('\n')
  return { verdict, ok: idbOk && lsOk, text }
}

/** The copyable details block, used on the stuck start-up screen and in Settings. */
export function DiagnosticDetails({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <>
      <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--hairline)] p-3 text-left text-[11px] leading-snug">{text}</pre>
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
  )
}

/** Settings → Troubleshooting: checks this device can save, in plain English. */
export function TroubleshootSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [report, setReport] = useState<DiagnosticReport | null>(null)
  useEffect(() => {
    if (!open) return
    setReport(null)
    void runDiagnostics({ includeCounts: true }).then(setReport)
  }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Check this device">
      {!report ? (
        <p className="text-sm text-muted">Checking…</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className={`rounded-xl px-3 py-2 text-[14px] leading-relaxed ${report.ok ? 'bg-accent-soft text-accent' : 'bg-[oklch(0.65_0.2_25/0.15)] text-[oklch(0.72_0.18_25)]'}`}>{report.verdict}</p>
          <p className="mt-2 text-[13px] text-muted">If something still isn’t right, copy these details and send them to whoever set up Ninefold for you.</p>
          <DiagnosticDetails text={report.text} />
        </div>
      )}
    </Sheet>
  )
}
