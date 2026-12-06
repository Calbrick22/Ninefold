import { describe, expect, it } from 'vitest'
import { guessIcon, suggestHabits, suggestTargets } from './suggestions'

describe('suggestions', () => {
  it('suggests relevant targets for a goal first, then general ones, skipping existing', () => {
    const t = suggestTargets('Run a marathon under 3:30', ['Sleep'])
    expect(t[0].name).toBe('Running')
    expect(t.map((x) => x.name)).not.toContain('Sleep')
    expect(t).toHaveLength(8)
  })
  it('suggests habits for a target, skipping existing titles', () => {
    const h = suggestHabits('Sleep', '', ['In bed by 22:30'])
    expect(h.length).toBeGreaterThan(0)
    expect(h.map((x) => x.title)).not.toContain('In bed by 22:30')
  })
  it('falls back to the goal when the target is unknown', () => {
    const h = suggestHabits('Zxq', 'Write a novel', [])
    expect(h[0].title).toBe('Write 500 words')
  })
  it('guesses icons from titles', () => {
    expect(guessIcon('Better sleep')).toBe('moon')
    expect(guessIcon('Save for a house deposit')).toBe('piggybank')
    expect(guessIcon('qwerty')).toBeUndefined()
  })
})
