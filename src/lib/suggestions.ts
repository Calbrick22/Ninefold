/**
 * Offline suggestions for targets, habits and icons. Nothing leaves the device.
 *
 * 1. The central goal is matched against whole-goal templates (lib/suggestionLibrary).
 *    A match suggests that goal's eight targets, each with goal-specific habits.
 * 2. Target titles are matched against general life areas, which also fill any gaps.
 * 3. Ideas that duplicate (or nearly duplicate) existing habits/targets are dropped.
 */
import type { Frequency } from '../db/types'
import { AREAS as RAW_AREAS, GOALS as RAW_GOALS, type RawArea, type RawGoal, type RawTarget } from './suggestionLibrary'

export interface HabitIdea {
  title: string
  frequency: Frequency
  count?: number
}

/** Parses "D Title | W3 Title | M Title" into habit ideas. */
export function parseHabits(spec: string): HabitIdea[] {
  return spec
    .split('|')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = /^([DWM])(\d*)\s+(.+)$/.exec(x)
      if (!m) return { title: x, frequency: 'daily' as const }
      const frequency: Frequency = m[1] === 'D' ? 'daily' : m[1] === 'W' ? 'weekly' : 'monthly'
      if (frequency === 'daily') return m[2] && Number(m[2]) > 1 ? { title: m[3], frequency, count: Number(m[2]) } : { title: m[3], frequency }
      return { title: m[3], frequency, count: m[2] ? Number(m[2]) : 1 }
    })
}

// ── Text matching ──────────────────────────────────────────────────────

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'my', 'me', 'i', 'be', 'by', 'with', 'at', 'is', 'no', 'do', 'per', 'every', 'each', 'than', 'more', 'less', 'once', 'twice', 'times', 'x', 'day', 'days', 'daily', 'week', 'weekly', 'month', 'monthly'])

/** Lowercase, '&'→'and', strip punctuation (keeping hyphenated words joined by a space). */
export function normalise(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/(\d)\s*(l|litre|litres|liter|liters)\b/g, '$1 litres')
    .replace(/\b(mins?|minute)\b/g, 'minutes')
    .replace(/\b(hrs?|hour)\b/g, 'hours')
    .replace(/\bsocials\b/g, 'social media')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `
}

function tokens(text: string): string[] {
  return normalise(text).trim().split(' ').filter((t) => t.length > 1 || /\d/.test(t))
}

/** Crude stemmer: enough for "runs/running/runner", "healthiest/health". */
function stem(word: string): string {
  return word.replace(/(iest|ing|ers|er|ies|est|ed|es|s)$/, '').replace(/(.)\1$/, '$1')
}

function wordMatch(a: string, b: string): boolean {
  if (a === b) return true
  const sa = stem(a)
  const sb = stem(b)
  if (sa.length >= 3 && sa === sb) return true
  return (sb.length >= 4 && a.startsWith(sb)) || (sa.length >= 4 && b.startsWith(sa))
}

/** How strongly `text` matches a keyword: phrases score 3, single words 1. */
function keywordScore(text: string, toks: string[], keyword: string): number {
  const k = normalise(keyword).trim()
  if (!k) return 0
  if (k.includes(' ')) return normalise(text).includes(` ${k} `) ? 3 : 0
  return toks.some((t) => wordMatch(t, k)) ? 1 : 0
}

function scoreKeywords(text: string, keywords: string[]): number {
  const toks = tokens(text)
  return keywords.reduce((n, k) => n + keywordScore(text, toks, k), 0)
}

/** Does a title name this thing? Exact name = 10, alias phrase/word = 5/3, keyword hits below. */
function nameScore(title: string, name: string, aliases: string[] = []): number {
  const t = normalise(title).trim()
  const n = normalise(name).trim()
  if (!t) return 0
  if (t === n) return 10
  if (aliases.some((a) => normalise(a).trim() === t)) return 8
  const toks = tokens(title)
  const nameToks = tokens(name)
  if (nameToks.length && nameToks.every((nt) => toks.some((x) => wordMatch(x, nt)))) return 6
  let best = 0
  for (const a of aliases) best = Math.max(best, keywordScore(title, toks, a) * 2)
  return best
}

// ── Near-duplicate detection ───────────────────────────────────────────

/** Meaningful words, stemmed; numbers and quantities ("150g", "3") are ignored. */
function contentWords(text: string): string[] {
  return tokens(text)
    .filter((t) => !STOP.has(t) && !/\d/.test(t))
    .map(stem)
}

/** True when two titles say essentially the same thing ("2L of Water" ≈ "2 litres of water"). */
export function similar(a: string, b: string): boolean {
  const x = contentWords(a)
  const y = contentWords(b)
  if (!x.length || !y.length) return normalise(a) === normalise(b)
  const shared = x.filter((w) => y.some((v) => wordMatch(w, v))).length
  // Mostly the same words, or one title is contained in the other ("Workout" ⊂ "Workout 3 times a week").
  const ratio = shared / Math.max(x.length, y.length)
  return ratio >= 0.6 || (shared === Math.min(x.length, y.length) && ratio >= 0.5)
}

function notDuplicate(title: string, existing: string[]): boolean {
  return !existing.some((e) => similar(title, e))
}

// ── Library lookups ────────────────────────────────────────────────────

interface Area extends Omit<RawArea, 'habits'> {
  habits: HabitIdea[]
}
interface GoalTemplate extends Omit<RawGoal, 'targets'> {
  targets: (Omit<RawTarget, 'habits'> & { habits: HabitIdea[] })[]
}

export const AREAS: Area[] = RAW_AREAS.map((a) => ({ ...a, habits: parseHabits(a.habits) }))
export const GOALS: GoalTemplate[] = RAW_GOALS.map((g) => ({ ...g, targets: g.targets.map((t) => ({ ...t, habits: parseHabits(t.habits) })) }))

/** The goal template that best fits the goal text, if any. */
export function matchGoal(goal: string): GoalTemplate | undefined {
  let best: GoalTemplate | undefined
  let bestScore = 0
  for (const g of GOALS) {
    const s = scoreKeywords(goal, g.keywords)
    if (s > bestScore) {
      best = g
      bestScore = s
    }
  }
  return best
}

/** Areas ranked by how well `text` names them. */
function rankedAreas(text: string): Area[] {
  const scored = AREAS.map((a) => ({ a, s: Math.max(nameScore(text, a.name), scoreKeywords(text, a.keywords)) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
  // Drop weak side-matches (e.g. "Social" also brushing against social-media marketing).
  const top = scored[0]?.s ?? 0
  return scored.filter((x) => x.s >= Math.max(1, top / 3)).map((x) => x.a)
}

/** Does an existing target title already cover this area/target? */
function covers(existing: string, name: string, aliases: string[] = [], keywords: string[] = []): boolean {
  return nameScore(existing, name, aliases) >= 6 || similar(existing, name) || (keywords.length > 0 && scoreKeywords(existing, keywords) > 0 && rankedAreas(existing)[0]?.name === name)
}

const GENERAL = ['Sleep', 'Fitness', 'Nutrition', 'Mindset', 'Learning', 'Friends', 'Finances', 'Character']

// ── Public API ─────────────────────────────────────────────────────────

/** Target names to suggest for a goal, excluding ones the user already has. */
export function suggestTargets(goal: string, existing: string[], limit = 8): { name: string; icon: string }[] {
  const out: { name: string; icon: string }[] = []
  const taken = (name: string, aliases: string[] = [], keywords: string[] = []) =>
    [...existing, ...out.map((o) => o.name)].some((e) => covers(e, name, aliases, keywords) || keywords.some((k) => normalise(k).trim() === normalise(e).trim()))
  const add = (name: string, icon: string, aliases?: string[], keywords?: string[]) => {
    if (out.length < limit && !taken(name, aliases, keywords)) out.push({ name, icon })
  }
  const tpl = matchGoal(goal)
  for (const t of tpl?.targets ?? []) add(t.name, t.icon, t.aliases)
  for (const a of rankedAreas(goal)) add(a.name, a.icon, undefined, a.keywords)
  for (const n of GENERAL) {
    const a = AREAS.find((x) => x.name === n)!
    add(a.name, a.icon, undefined, a.keywords)
  }
  return out
}

/**
 * Habit ideas for a target, tailored to the goal when it matches a template:
 * goal-specific habits for this target first, then the matching life area's habits.
 * Existing habits (and near-duplicates of them) are skipped.
 */
export function suggestHabits(target: string, goal: string, existing: string[], limit = 6): HabitIdea[] {
  const out: HabitIdea[] = []
  const push = (ideas: HabitIdea[]) => {
    for (const h of ideas) {
      if (out.length >= limit) return
      if (notDuplicate(h.title, existing) && notDuplicate(h.title, out.map((o) => o.title))) out.push(h)
    }
  }
  const tpl = matchGoal(goal)
  if (tpl) {
    const ranked = tpl.targets
      .map((t) => ({ t, s: nameScore(target, t.name, t.aliases) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
    if (ranked[0]) push(ranked[0].t.habits)
  }
  let areas = rankedAreas(target)
  if (!areas.length) areas = rankedAreas(goal)
  for (const a of areas.slice(0, 2)) push(a.habits)
  if (!out.length) push(AREAS.find((a) => a.name === 'Mindset')!.habits)
  return out
}

/** Best-guess icon for a target or goal title. */
export function guessIcon(title: string): string | undefined {
  const area = rankedAreas(title)[0]
  if (area) return area.icon
  for (const g of GOALS) for (const t of g.targets) if (nameScore(title, t.name, t.aliases) >= 6) return t.icon
  return matchGoal(title)?.icon
}

/** Icon for the central goal: the matching template's icon first. */
export function guessGoalIcon(goal: string): string | undefined {
  return matchGoal(goal)?.icon ?? rankedAreas(goal)[0]?.icon
}
