import { describe, expect, it } from 'vitest'
import { buildReminderIcs } from './calendar'

describe('buildReminderIcs', () => {
  it('creates a daily repeating event with an alert at the chosen local time', () => {
    const ics = buildReminderIcs('21:05', 'https://example.com/app/#/checkin', new Date(2026, 11, 6, 12))
    expect(ics).toContain('DTSTART:20261206T210500')
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('URL:https://example.com/app/#/checkin')
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR')
  })
})
