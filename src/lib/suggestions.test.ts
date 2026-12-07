import { describe, expect, it } from 'vitest'
import { GOALS, AREAS, guessGoalIcon, guessIcon, matchGoal, parseHabits, similar, suggestHabits, suggestTargets } from './suggestions'
import { ICON_NAMES } from './icons'

describe('library integrity', () => {
  it('only uses icons that exist, and every goal has 8 targets', () => {
    for (const g of GOALS) {
      expect(ICON_NAMES).toContain(g.icon)
      expect(g.targets, g.id).toHaveLength(8)
      for (const t of g.targets) {
        expect(ICON_NAMES, `${g.id}/${t.name}`).toContain(t.icon)
        expect(t.habits.length, `${g.id}/${t.name}`).toBeGreaterThan(0)
      }
    }
    for (const a of AREAS) expect(ICON_NAMES, a.name).toContain(a.icon)
  })
  it('parses the compact habit format', () => {
    expect(parseHabits('D Walk | W3 Gym | M Review')).toEqual([
      { title: 'Walk', frequency: 'daily' },
      { title: 'Gym', frequency: 'weekly', count: 3 },
      { title: 'Review', frequency: 'monthly', count: 1 },
    ])
  })
  it('keeps a count on daily habits done several times a day', () => {
    expect(parseHabits('D2 Drink 1 litre of water | D1 Floss')).toEqual([
      { title: 'Drink 1 litre of water', frequency: 'daily', count: 2 },
      { title: 'Floss', frequency: 'daily' },
    ])
  })
  it('offers a several-times-a-day idea for hydration', () => {
    const ideas = suggestHabits('Drink more water', 'Feel healthier', [])
    expect(ideas.some((i) => i.frequency === 'daily' && (i.count ?? 1) > 1)).toBe(true)
  })
})

describe('goal templates', () => {
  it.each([
    ['Run a marathon under 3:30', 'marathon'],
    ['Do my first parkrun', 'start-running'],
    ['Lose 2 stone by summer', 'weight-loss'],
    ['Become the best version of myself', 'best-self'],
    ['Write and publish a novel', 'novel'],
    ['Save for a house deposit', 'house'],
    ['Get promoted to senior manager', 'promotion'],
    ['Be fluent in Spanish', 'language'],
    ['Launch my side hustle', 'business'],
    ['Be a more patient dad', 'parenting'],
    ['Quit drinking for a year', 'sober'],
    ['Grow my YouTube channel to 10k subscribers', 'creator'],
  ])('%s → %s', (goal, id) => {
    expect(matchGoal(goal)?.id).toBe(id)
  })
  it('suggests the template targets first, skipping ones the user already has', () => {
    const t = suggestTargets('Run a marathon under 3:30', ['Sleep'])
    expect(t.slice(0, 3).map((x) => x.name)).toEqual(['Endurance', 'Speed', 'Strength'])
    expect(t.map((x) => x.name)).not.toContain('Sleep')
    expect(t).toHaveLength(8)
  })
  it('treats aliases as already taken (no "Growth" when you have "CPD")', () => {
    const t = suggestTargets('Become the best version of myself', ['CPD', 'Patience']).map((x) => x.name)
    expect(t).not.toContain('Growth')
    expect(t).not.toContain('Character')
  })
})

describe('habit suggestions', () => {
  it('tailors a shared target name to the goal', () => {
    const marathon = suggestHabits('Nutrition', 'Run a marathon', []).map((h) => h.title)
    const weight = suggestHabits('Nutrition', 'Lose 10kg', []).map((h) => h.title)
    expect(marathon[0]).toBe('Carbs with every meal')
    expect(weight[0]).toBe('Track what I eat')
  })
  it('finds habits for less common targets', () => {
    expect(suggestHabits('Self-Awareness', '', []).map((h) => h.title)).toContain('Name my emotions')
    expect(suggestHabits('CPD', '', [])[0].title).toBe('CPD hour')
    expect(suggestHabits('Patience', '', []).length).toBeGreaterThan(3)
  })
  it('matches a target to a template alias', () => {
    expect(suggestHabits('CPD', 'Become the best version of myself', [])[0].title).toBe('CPD hour')
  })
  it('skips near-duplicates of existing habits', () => {
    const h = suggestHabits('Nutrition', 'Become the best version of myself', ['2L of Water', 'Meal prep']).map((x) => x.title)
    expect(h).not.toContain('2 litres of water')
    expect(h.some((x) => /meal prep/i.test(x))).toBe(false)
  })
  it('falls back to the goal when the target is unknown', () => {
    expect(suggestHabits('Zxq', 'Write a novel', [])[0].title).toBe('Write 500 words')
  })
})

describe('similar', () => {
  it.each([
    ['2L of Water', '2 litres of water', true],
    ['No caffeine after 1500', 'No caffeine after 2pm', true],
    ['8 Hours of Sleep', '8 hours of sleep', true],
    ['Read before bed', 'Read 20 pages', false],
    ['Walk the dog', 'Wash the car', false],
    ['15 Mins Exercise', '15 minutes of exercise', true],
    ['Workout 3 Times a Week', 'Workout', true],
    ['Read before bed', 'In bed by 22:30', false],
  ])('%s ≈ %s → %s', (a, b, expected) => {
    expect(similar(a, b)).toBe(expected)
  })
})

describe('icons', () => {
  it('guesses icons from titles', () => {
    expect(guessIcon('Better sleep')).toBe('moon')
    expect(guessIcon('Save for a house deposit')).toBe('piggybank')
    expect(guessIcon('CPD')).toBe('graduation')
    expect(guessIcon('Self-Awareness')).toBe('lightbulb')
    expect(guessIcon('qwerty')).toBeUndefined()
    expect(guessGoalIcon('Run a marathon')).toBe('footprints')
  })
})

describe('real-world chart shapes', () => {
  const goal = 'Become the best version of myself'
  it('does not re-suggest habits the user already has in other words', () => {
    expect(suggestHabits('Fitness', goal, ['Workout 3 times a week', 'Run twice a week']).map((h) => h.title)).not.toContain('Workout')
    expect(suggestHabits('Nutrition', goal, ['150g+ Protein']).map((h) => h.title)).not.toContain('Protein target')
  })
  it('keeps social suggestions about people, not social media', () => {
    expect(suggestHabits('Social', goal, []).map((h) => h.title)).not.toContain('Post useful content')
  })
  it('does not offer targets that overlap ones the user has', () => {
    const t = suggestTargets(goal, ['Social', 'CPD', 'Patience']).map((x) => x.name)
    expect(t).not.toContain('Friends')
    expect(t).not.toContain('Learning')
    expect(t).not.toContain('Character')
  })
})
