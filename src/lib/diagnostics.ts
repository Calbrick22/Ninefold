/** A small in-memory log of recent errors, shown when start-up gets stuck. */
const lines: string[] = []

export function note(line: string) {
  lines.push(`${new Date().toISOString().slice(11, 19)} ${line}`.slice(0, 400))
  if (lines.length > 25) lines.shift()
}

export function recentLog(): string[] {
  return [...lines]
}

export function installDiagnostics() {
  const origError = console.error
  console.error = (...args: unknown[]) => {
    note('error: ' + args.map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : safe(a))).join(' '))
    origError(...args)
  }
  const origWarn = console.warn
  console.warn = (...args: unknown[]) => {
    note('warn: ' + args.map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : safe(a))).join(' '))
    origWarn(...args)
  }
  window.addEventListener('error', (e) => note('uncaught: ' + (e.message || String(e.error))))
  window.addEventListener('unhandledrejection', (e) => note('rejection: ' + (e.reason instanceof Error ? e.reason.message : safe(e.reason))))
}

function safe(v: unknown): string {
  try {
    return JSON.stringify(v)?.slice(0, 200) ?? String(v)
  } catch {
    return String(v)
  }
}

if (typeof window !== 'undefined') installDiagnostics()
