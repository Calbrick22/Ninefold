import { describe, expect, it } from 'vitest'
import { latestNote, mergeNotes } from './notes'

describe('mergeNotes', () => {
  it('keeps single notes as they are', () => {
    const n = { id: 'a', date: '2026-03-01', wentWell: 'Run' }
    expect(mergeNotes([n])).toEqual([n])
  })
  it('combines two devices’ notes for the same day, newest edit winning', () => {
    const merged = mergeNotes([
      { id: 'phone', date: '2026-03-01', wentWell: 'Run', improve: 'Sleep earlier', doneAt: 200, updatedAt: 1 },
      { id: 'tablet', date: '2026-03-01', improve: 'Bed by 22:30', grateful: ['Tea', '', ''], doneAt: 100, updatedAt: 2 },
      { id: 'other', date: '2026-03-02', wentWell: 'Swim' },
    ])
    expect(merged).toHaveLength(2)
    const day = merged.find((n) => n.date === '2026-03-01')!
    expect(day).toMatchObject({ id: 'tablet', wentWell: 'Run', improve: 'Bed by 22:30', grateful: ['Tea', '', ''], doneAt: 100 })
  })
  it('does not let an empty field wipe a filled one', () => {
    const [day] = mergeNotes([
      { id: 'a', date: '2026-03-01', wentWell: 'Run', updatedAt: 1 },
      { id: 'b', date: '2026-03-01', wentWell: '', updatedAt: 2 },
    ])
    expect(day.wentWell).toBe('Run')
  })
  it('picks the latest note to edit', () => {
    expect(latestNote([{ id: 'a', date: 'd', updatedAt: 5 }, { id: 'b', date: 'd', updatedAt: 9 }])?.id).toBe('b')
    expect(latestNote([])).toBeUndefined()
  })
})
