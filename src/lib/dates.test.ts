import { describe, expect, it } from 'vitest'
import { addDaysKey, logicalDay, periodOf } from './dates'

describe('logicalDay (day boundary)', () => {
  it('counts activity before the 4am cutoff towards the previous day', () => {
    expect(logicalDay(new Date(2026, 2, 10, 1, 30), 4)).toBe('2026-03-09')
    expect(logicalDay(new Date(2026, 2, 10, 3, 59), 4)).toBe('2026-03-09')
  })
  it('counts activity at or after the cutoff towards the same day', () => {
    expect(logicalDay(new Date(2026, 2, 10, 4, 0), 4)).toBe('2026-03-10')
    expect(logicalDay(new Date(2026, 2, 10, 23, 59), 4)).toBe('2026-03-10')
  })
  it('handles month and year boundaries', () => {
    expect(logicalDay(new Date(2026, 0, 1, 2, 0), 4)).toBe('2025-12-31')
    expect(logicalDay(new Date(2026, 2, 1, 0, 15), 4)).toBe('2026-02-28')
  })
  it('respects a custom cutoff, including midnight (0)', () => {
    expect(logicalDay(new Date(2026, 2, 10, 5, 0), 6)).toBe('2026-03-09')
    expect(logicalDay(new Date(2026, 2, 10, 0, 5), 0)).toBe('2026-03-10')
  })
})

describe('periodOf', () => {
  it('starts weeks on Monday', () => {
    // 2026-03-08 is a Sunday, 2026-03-09 a Monday
    expect(periodOf('2026-03-08', 'weekly')).toEqual({ start: '2026-03-02', end: '2026-03-08' })
    expect(periodOf('2026-03-09', 'weekly')).toEqual({ start: '2026-03-09', end: '2026-03-15' })
  })
  it('handles calendar months, including leap years', () => {
    expect(periodOf('2028-02-14', 'monthly')).toEqual({ start: '2028-02-01', end: '2028-02-29' })
  })
  it('adds days across DST changes without drifting', () => {
    expect(addDaysKey('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDaysKey('2026-10-24', 2)).toBe('2026-10-26')
  })
})
