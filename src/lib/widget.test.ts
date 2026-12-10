import { describe, expect, it } from 'vitest'
import type { Habit, Target } from '../db/types'
import { createContext } from './scoring'
import { buildWidgetSnapshot } from './widget'
import { oklchToHex, scoreHex } from './color'

const target = (id: string, position: number): Target => ({ id, goalId: 'g', title: id, position, archived: false, color: '#2dd4bf' })
const habit = (id: string, targetId: string): Habit => ({
  id,
  targetId,
  title: id,
  position: 0,
  frequency: 'daily',
  targetCount: 1,
  archived: false,
  createdAt: 0,
  startDate: '2026-12-01',
})

describe('oklchToHex', () => {
  it('converts the extremes and stays in gamut', () => {
    expect(oklchToHex(1, 0, 0)).toBe('#ffffff')
    expect(oklchToHex(0, 0, 0)).toBe('#000000')
    expect(scoreHex(0)).toMatch(/^#[0-9a-f]{6}$/)
    expect(scoreHex(1)).toMatch(/^#[0-9a-f]{6}$/)
  })
  it('makes low scores red and high scores green', () => {
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const [r0, g0] = rgb(scoreHex(0))
    const [r1, g1] = rgb(scoreHex(1))
    expect(r0).toBeGreaterThan(g0)
    expect(g1).toBeGreaterThan(r1)
  })
})

describe('buildWidgetSnapshot', () => {
  const targets = [target('Fitness', 0), target('Sleep', 3)]
  const habits = [habit('run', 'Fitness'), habit('bed', 'Sleep')]
  const scoring = createContext({
    habits,
    targets,
    checkIns: [
      { id: '1', habitId: 'run', date: '2026-12-09', count: 1 },
      { id: '2', habitId: 'bed', date: '2026-12-09', count: 1 },
      { id: '3', habitId: 'run', date: '2026-12-10', count: 1 },
    ],
    notes: [{ date: '2026-12-09', doneAt: 1 }],
    startedOn: '2026-12-01',
  })
  const snap = buildWidgetSnapshot({ scoring, today: '2026-12-10', cutoffHour: 4, targets, doneTonight: false, goal: { id: 'g', title: 'Marathon', createdAt: 0 } as never })

  it('counts tonight and the streak', () => {
    expect(snap.done).toBe(1)
    expect(snap.total).toBe(2)
    expect(snap.nextTotal).toBe(2)
    expect(snap.checkedInToday).toBe(true)
    expect(snap.streak).toBe(2)
  })
  it('lays the targets out like the chart, with the goal in the centre', () => {
    expect(snap.cells).toHaveLength(9)
    expect(snap.cells[0]?.title).toBe('Fitness') // position 0 = top left
    expect(snap.cells[5]?.title).toBe('Sleep') // position 3 = middle right
    expect(snap.cells[4]).toBeNull()
    expect(snap.goal?.title).toBe('Marathon')
  })
  it('has the last seven days ending today', () => {
    expect(snap.week.map((d) => d.day)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'])
    expect(snap.week[5].score).toBe(1)
    expect(snap.week[6].letter).toBe('T')
  })
})
