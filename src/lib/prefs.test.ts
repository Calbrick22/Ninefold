import { describe, expect, it } from 'vitest'
import { mergePrefs } from './prefs'

describe('mergePrefs', () => {
  it('is empty with nothing shared yet', () => {
    expect(mergePrefs([])).toEqual({})
  })
  it('takes the newest day cutoff and the earliest start date', () => {
    expect(
      mergePrefs([
        { id: 'phone', dayCutoffHour: 0, cutoffAt: 10, startedOn: '2026-12-06' },
        { id: 'tablet', dayCutoffHour: 3, cutoffAt: 20, startedOn: '2026-12-07' },
      ]),
    ).toEqual({ dayCutoffHour: 3, startedOn: '2026-12-06' })
  })
  it('ignores records that only carry a start date when choosing the cutoff', () => {
    expect(mergePrefs([{ id: 'a', dayCutoffHour: 0, cutoffAt: 1 }, { id: 'b', startedOn: '2026-12-01' }])).toEqual({ dayCutoffHour: 0, startedOn: '2026-12-01' })
  })
})
