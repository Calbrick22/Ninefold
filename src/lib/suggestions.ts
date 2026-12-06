/**
 * Offline, keyword-based suggestions for targets, habits and icons.
 * Nothing leaves the device: we match words in the goal/target titles against a
 * built-in library of common Mandala Chart areas.
 */
import type { Frequency } from '../db/types'

export interface HabitIdea {
  title: string
  frequency: Frequency
  count?: number
}

interface Area {
  /** Name offered as a target. */
  name: string
  icon: string
  /** Words that point to this area (matched against word stems). */
  keywords: string[]
  habits: HabitIdea[]
}

const d = (title: string): HabitIdea => ({ title, frequency: 'daily' })
const w = (title: string, count = 1): HabitIdea => ({ title, frequency: 'weekly', count })
const m = (title: string, count = 1): HabitIdea => ({ title, frequency: 'monthly', count })

export const AREAS: Area[] = [
  { name: 'Fitness', icon: 'dumbbell', keywords: ['fit', 'fitness', 'gym', 'strength', 'strong', 'muscle', 'workout', 'exercise', 'tone', 'body', 'lift'], habits: [d('10k steps'), w('Strength session', 3), d('Stretch for 10 minutes'), w('Cardio session', 2), d('Take the stairs'), m('Try a new class')] },
  { name: 'Running', icon: 'footprints', keywords: ['run', 'running', 'marathon', '5k', '10k', 'race', 'jog', 'parkrun', 'ultra'], habits: [w('Easy run', 3), w('Long run'), w('Intervals or tempo'), d('Mobility for 10 minutes'), w('Strides'), m('Run a timed 5k')] },
  { name: 'Speed', icon: 'zap', keywords: ['speed', 'fast', 'faster', 'pace', 'sprint', 'quick', 'pb', 'pr'], habits: [w('Interval session'), w('Tempo run'), w('Strides', 2), d('Plyometrics for 5 minutes'), m('Time trial')] },
  { name: 'Endurance', icon: 'activity', keywords: ['endurance', 'stamina', 'triathlon', 'cycling', 'cycle', 'swim', 'ironman', 'ride'], habits: [w('Zone 2 session', 3), w('Long ride or swim'), d('Log training'), w('Brick workout'), m('Test session')] },
  { name: 'Sleep', icon: 'moon', keywords: ['sleep', 'rest', 'tired', 'energy', 'recover', 'recovery', 'bed', 'insomnia'], habits: [d('In bed by 22:30'), d('No screens after 22:00'), d('No caffeine after 2pm'), d('Same wake-up time'), d('Wind-down routine'), w('Wash bedding')] },
  { name: 'Nutrition', icon: 'salad', keywords: ['eat', 'eating', 'diet', 'nutrition', 'food', 'weight', 'lose', 'healthy', 'health', 'vegan', 'protein', 'fat'], habits: [d('5 portions of fruit & veg'), d('Drink 2 litres of water'), d('No snacking after dinner'), d('Protein with every meal'), w('Meal prep'), d('No sugary drinks')] },
  { name: 'Hydration', icon: 'droplet', keywords: ['water', 'hydrate', 'hydration', 'drink'], habits: [d('Glass of water on waking'), d('2 litres of water'), d('No alcohol')] },
  { name: 'Mindset', icon: 'brain', keywords: ['mind', 'mindset', 'mental', 'confidence', 'resilience', 'focus', 'discipline', 'motivation', 'positive', 'happy', 'happiness'], habits: [d('Meditate 10 minutes'), d('Write 3 gratitudes'), d('Visualise the goal'), d('Read 10 pages'), w('Weekly review'), d('One hard thing first')] },
  { name: 'Calm', icon: 'leaf', keywords: ['stress', 'anxiety', 'calm', 'peace', 'wellbeing', 'balance', 'burnout', 'relax'], habits: [d('Breathing exercise'), d('Walk outside'), d('Journal'), d('Phone-free first hour'), w('Digital detox evening'), m('Day fully off')] },
  { name: 'Learning', icon: 'book', keywords: ['learn', 'learning', 'study', 'read', 'reading', 'knowledge', 'course', 'exam', 'degree', 'skill', 'skills'], habits: [d('Study for 30 minutes'), d('Read 20 pages'), w('Practice test'), d('Review flashcards'), w('Teach someone what I learned'), m('Finish a book')] },
  { name: 'Language', icon: 'languages', keywords: ['language', 'spanish', 'french', 'german', 'japanese', 'italian', 'mandarin', 'fluent', 'speak'], habits: [d('15 minutes of practice'), d('Learn 10 new words'), w('Conversation practice', 2), d('Listen to a podcast'), w('Write a short paragraph'), m('Watch a film without subtitles')] },
  { name: 'Career', icon: 'briefcase', keywords: ['career', 'job', 'work', 'promotion', 'promoted', 'manager', 'lead', 'leader', 'interview', 'professional'], habits: [d('Plan tomorrow’s top 3'), d('Deep work block'), w('Reach out to someone in my network'), w('Ask for feedback'), m('Update my brag document'), d('Inbox to zero')] },
  { name: 'Business', icon: 'rocket', keywords: ['business', 'startup', 'company', 'founder', 'launch', 'customers', 'sales', 'revenue', 'side', 'product', 'clients'], habits: [d('Talk to a customer'), d('Ship something'), w('Review the numbers'), w('Outreach to 10 leads'), d('Write or post content'), m('Monthly strategy review')] },
  { name: 'Finances', icon: 'piggybank', keywords: ['money', 'save', 'saving', 'savings', 'finance', 'financial', 'debt', 'invest', 'investing', 'budget', 'rich', 'wealth', 'house', 'mortgage', 'deposit'], habits: [d('Log spending'), d('No impulse buys'), w('Review budget'), m('Move money to savings'), m('Invest on payday'), w('Cook instead of takeaway', 3)] },
  { name: 'Relationships', icon: 'heart', keywords: ['relationship', 'relationships', 'partner', 'marriage', 'wife', 'husband', 'love', 'dating', 'romance'], habits: [d('Phone-free dinner together'), d('Say something appreciative'), w('Date night'), w('Plan something for us'), m('Surprise them')] },
  { name: 'Family & friends', icon: 'users', keywords: ['family', 'friends', 'friend', 'kids', 'children', 'parent', 'parents', 'social', 'community', 'people', 'connect'], habits: [d('Quality time with the kids'), w('Call a family member'), w('Message a friend', 2), m('See friends in person', 2), d('Ask someone how they are')] },
  { name: 'Creativity', icon: 'palette', keywords: ['creative', 'creativity', 'art', 'paint', 'painting', 'draw', 'drawing', 'design', 'photo', 'photography', 'craft'], habits: [d('Create for 20 minutes'), d('Sketch something'), w('Finish a small piece'), w('Study a master'), m('Share my work')] },
  { name: 'Writing', icon: 'pen', keywords: ['write', 'writing', 'novel', 'book', 'author', 'blog', 'poetry', 'story', 'publish', 'journal'], habits: [d('Write 500 words'), d('Read in my genre'), w('Edit a chapter'), w('Publish a post'), m('Submit to a magazine or agent')] },
  { name: 'Music', icon: 'music', keywords: ['music', 'guitar', 'piano', 'sing', 'singing', 'song', 'band', 'instrument', 'drums', 'violin'], habits: [d('Practise for 20 minutes'), d('Scales and technique'), w('Learn a new song'), w('Record myself'), m('Play for someone')] },
  { name: 'Coding', icon: 'code', keywords: ['code', 'coding', 'programming', 'developer', 'software', 'engineer', 'app', 'tech', 'data'], habits: [d('Code for 30 minutes'), d('Solve one problem'), w('Ship a small feature'), w('Read a technical article', 2), m('Finish a side project milestone')] },
  { name: 'Home', icon: 'home', keywords: ['home', 'house', 'clean', 'tidy', 'organised', 'organized', 'declutter', 'garden'], habits: [d('10-minute tidy'), d('Make the bed'), w('Deep clean one room'), w('Declutter one drawer'), m('Fix one thing')] },
  { name: 'Spirituality', icon: 'sparkles', keywords: ['spiritual', 'faith', 'prayer', 'pray', 'god', 'church', 'meaning', 'purpose', 'soul'], habits: [d('Prayer or reflection'), d('Read scripture or philosophy'), w('Attend a service or gathering'), m('Volunteer')] },
  { name: 'Giving back', icon: 'handheart', keywords: ['volunteer', 'charity', 'give', 'giving', 'kind', 'kindness', 'help', 'impact'], habits: [d('One act of kindness'), w('Volunteer'), m('Donate'), w('Mentor someone')] },
  { name: 'Travel', icon: 'plane', keywords: ['travel', 'trip', 'adventure', 'explore', 'world', 'abroad'], habits: [w('Research the next trip'), m('Explore somewhere new locally'), d('Put money in the travel fund')] },
  { name: 'Character', icon: 'shield', keywords: ['character', 'habits', 'better', 'person', 'integrity', 'harada', 'ohtani', 'baseball', 'luck', 'manners'], habits: [d('Pick up litter'), d('Greet people warmly'), d('Keep my room tidy'), d('Thank someone'), d('Be positive'), w('Help someone without being asked')] },
]

function words(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9']+/).filter((x) => x.length > 1)
}

function matches(text: string, keyword: string): boolean {
  return words(text).some((wd) => wd === keyword || (keyword.length >= 4 && wd.startsWith(keyword)) || (wd.length >= 4 && keyword.startsWith(wd)))
}

function score(text: string, area: Area): number {
  if (!text.trim()) return 0
  let n = 0
  for (const k of area.keywords) if (matches(text, k)) n++
  if (matches(text, area.name.toLowerCase().split(' ')[0])) n += 2
  return n
}

/** Areas ranked by relevance to `text` (only areas that match). */
function ranked(text: string): Area[] {
  return AREAS.map((a) => ({ a, s: score(text, a) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .map((x) => x.a)
}

const GENERAL = ['Sleep', 'Fitness', 'Nutrition', 'Mindset', 'Learning', 'Family & friends', 'Finances', 'Character']

/** Target names to suggest for a goal, excluding ones the user already has. */
export function suggestTargets(goal: string, existing: string[], limit = 8): { name: string; icon: string }[] {
  const have = new Set(existing.map((e) => e.trim().toLowerCase()))
  const out: Area[] = []
  for (const a of [...ranked(goal), ...GENERAL.map((n) => AREAS.find((x) => x.name === n)!)]) {
    if (!out.includes(a) && !have.has(a.name.toLowerCase())) out.push(a)
  }
  return out.slice(0, limit).map((a) => ({ name: a.name, icon: a.icon }))
}

/** Habit ideas for a target (falling back to the goal), excluding existing habit titles. */
export function suggestHabits(target: string, goal: string, existing: string[], limit = 6): HabitIdea[] {
  const have = new Set(existing.map((e) => e.trim().toLowerCase()))
  let areas = ranked(target)
  if (!areas.length) areas = ranked(goal)
  if (!areas.length) areas = [AREAS.find((a) => a.name === 'Mindset')!]
  const out: HabitIdea[] = []
  for (const a of areas.slice(0, 2)) for (const h of a.habits) if (!have.has(h.title.toLowerCase()) && !out.some((o) => o.title === h.title)) out.push(h)
  return out.slice(0, limit)
}

/** Best-guess icon for a title, or undefined if nothing matches. */
export function guessIcon(title: string): string | undefined {
  return ranked(title)[0]?.icon
}
