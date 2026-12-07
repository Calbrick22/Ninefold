import type { DayKey, SharedPrefs } from '../db/types'

/**
 * Settings that change what the data means (when a day starts, when you started), shared
 * between synced devices. Each device may have written its own record: the newest
 * day-cutoff choice wins, and the earliest start date.
 */
export function mergePrefs(rows: SharedPrefs[]): { dayCutoffHour?: number; startedOn?: DayKey } {
  let cutoff: SharedPrefs | undefined
  let startedOn: DayKey | undefined
  for (const r of rows) {
    if (r.dayCutoffHour !== undefined && (!cutoff || (r.cutoffAt ?? 0) > (cutoff.cutoffAt ?? 0))) cutoff = r
    if (r.startedOn && (!startedOn || r.startedOn < startedOn)) startedOn = r.startedOn
  }
  const out: { dayCutoffHour?: number; startedOn?: DayKey } = {}
  if (cutoff) out.dayCutoffHour = cutoff.dayCutoffHour
  if (startedOn) out.startedOn = startedOn
  return out
}
