import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addMonths, format, getDay, startOfMonth, endOfMonth, subWeeks, startOfWeek } from 'date-fns'
import { useAppData } from '../hooks/useAppData'
import {
  bestStreak,
  checkInDays,
  countOn,
  doneOn,
  targetOf,
  currentStreak,
  dailyScore,
  habitStreak,
  isActiveOn,
  mostMissed,
  periodHistory,
  targetRate,
  windowFrom,
} from '../lib/scoring'
import { daysBetween, diffDays, fromKey, toKey } from '../lib/dates'
import { pct, scoreColor } from '../lib/color'
import type { DayKey, Habit } from '../db/types'
import { Card, FreqBadge, PageHeader, Segmented } from '../components/ui'
import { Sheet } from '../components/Sheet'
import { NfIcon } from '../lib/icons'
import { CheckIcon, ChevronLeft, ChevronRight, CloseIcon, FlameIcon } from '../components/Icons'

const stagger = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, type: 'spring' as const, stiffness: 260, damping: 28 },
})

export function InsightsScreen() {
  const { habits, allHabits, targets } = useAppData()
  const [selected, setSelected] = useState<DayKey | null>(null)

  if (allHabits.length === 0) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <PageHeader title="Insights" />
        <Card className="text-center">
          <p className="font-semibold">No data yet</p>
          <p className="mt-1 text-sm text-muted">Add habits on the Chart tab and check in tonight. Your heatmap starts filling in from day one.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader title="Insights" subtitle="Consistency" />
      <div className="flex flex-col gap-4">
        <motion.div {...stagger(0)}>
          <StreakTiles />
        </motion.div>
        <motion.div {...stagger(1)}>
          <Heatmap onSelect={setSelected} />
        </motion.div>
        <motion.div {...stagger(2)}>
          <WeeklyReview />
        </motion.div>
        {targets.length > 0 && (
          <motion.div {...stagger(3)}>
            <TargetBreakdown />
          </motion.div>
        )}
        {habits.some((h) => h.frequency !== 'daily') && (
          <motion.div {...stagger(4)}>
            <PeriodicHabits />
          </motion.div>
        )}
        <motion.div {...stagger(5)}>
          <TopStreaks />
        </motion.div>
      </div>
      <DaySheet day={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

// ── Streak tiles ───────────────────────────────────────────────────────

function StreakTiles() {
  const { scoring, today } = useAppData()
  const days = useMemo(() => checkInDays(scoring), [scoring])
  const current = currentStreak(days, today)
  const best = Math.max(bestStreak(days), current)
  const tiles = [
    { label: 'Check-in streak', value: current, unit: current === 1 ? 'night' : 'nights', icon: true },
    { label: 'Best streak', value: best, unit: best === 1 ? 'night' : 'nights' },
    { label: 'Nights logged', value: days.size, unit: 'total' },
  ]
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="glass rounded-[22px] p-4">
          <div className="text-[11px] font-medium leading-tight text-muted">{t.label}</div>
          <div className="tabular mt-2 flex items-center gap-1 text-[28px] font-bold leading-none">
            {t.icon && t.value > 0 && <FlameIcon size={20} className="text-[oklch(0.75_0.16_55)]" />}
            {t.value}
          </div>
          <div className="mt-1 text-[11px] text-faint">{t.unit}</div>
        </div>
      ))}
    </div>
  )
}

// ── Heatmap ────────────────────────────────────────────────────────────

function cellStyle(score: number | null, future: boolean): React.CSSProperties {
  if (future) return { background: 'transparent', border: '1px dashed var(--hairline)' }
  if (score === null) return { background: 'var(--neutral-cell)' }
  return { background: scoreColor(score, 0.92) }
}

function Legend() {
  return (
    <div className="mt-4 flex items-center justify-between text-[11px] text-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-[4px] bg-[var(--neutral-cell)]" /> No data
      </span>
      <span className="flex items-center gap-1.5">
        0%
        <span className="h-3 w-24 rounded-full" style={{ background: `linear-gradient(90deg, ${scoreColor(0)}, ${scoreColor(0.5)}, ${scoreColor(1)})` }} />
        100%
      </span>
    </div>
  )
}

function Heatmap({ onSelect }: { onSelect: (d: DayKey) => void }) {
  const [view, setView] = useState<'month' | 'year'>('month')
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Daily consistency</h2>
          <p className="text-xs text-muted">Daily habits done ÷ due. Tap a day for details.</p>
        </div>
        <div className="w-36 shrink-0">
          <Segmented
            id="heat-view"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
          />
        </div>
      </div>
      {view === 'month' ? <MonthView onSelect={onSelect} /> : <YearView onSelect={onSelect} />}
      <Legend />
    </Card>
  )
}

function MonthView({ onSelect }: { onSelect: (d: DayKey) => void }) {
  const { scoring, today } = useAppData()
  const [offset, setOffset] = useState(0)
  const month = addMonths(startOfMonth(fromKey(today)), offset)
  const days = daysBetween(toKey(month), toKey(endOfMonth(month)))
  const lead = (getDay(month) + 6) % 7 // Monday-first
  const scores = days.map((d) => ({ d, s: dailyScore(scoring, d) }))
  const valid = scores.filter((x) => x.d <= today && x.s.score !== null)
  const avg = valid.length ? valid.reduce((a, x) => a + (x.s.score ?? 0), 0) / valid.length : null

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button aria-label="Previous month" className="grid h-10 w-10 place-items-center rounded-full text-muted" onClick={() => setOffset(offset - 1)}>
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <div className="text-[15px] font-semibold">{format(month, 'MMMM yyyy')}</div>
          <div className="tabular text-xs text-muted">Average {pct(avg)}</div>
        </div>
        <button aria-label="Next month" disabled={offset >= 0} className="grid h-10 w-10 place-items-center rounded-full text-muted disabled:opacity-25" onClick={() => setOffset(offset + 1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-medium text-faint">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }, (_, i) => (
          <div key={`l${i}`} />
        ))}
        {scores.map(({ d, s }) => {
          const future = d > today
          const label = future ? '' : s.score === null ? 'no data' : `${pct(s.score)} (${s.done}/${s.total})`
          return (
            <button
              key={d}
              disabled={future}
              onClick={() => onSelect(d)}
              title={`${format(fromKey(d), 'EEE d MMM')}: ${label}`}
              aria-label={`${format(fromKey(d), 'EEEE d MMMM')}: ${label}`}
              className={`group relative flex aspect-square flex-col items-center justify-center rounded-[10px] ${d === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-transparent' : ''}`}
              style={cellStyle(s.score, future)}
            >
              <span className={`tabular text-[12px] font-semibold ${s.score !== null && !future ? 'text-[#10121f]' : 'text-muted'}`}>{fromKey(d).getDate()}</span>
              {s.score !== null && !future && <span className="tabular text-[8.5px] font-medium text-[#10121f]/70">{Math.round(s.score * 100)}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function YearView({ onSelect }: { onSelect: (d: DayKey) => void }) {
  const { scoring, today } = useAppData()
  const scroller = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ d: DayKey; s: ReturnType<typeof dailyScore> } | null>(null)
  const end = fromKey(today)
  const start = startOfWeek(subWeeks(end, 52), { weekStartsOn: 1 })
  const days = daysBetween(toKey(start), today)
  const weeks: DayKey[][] = []
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))

  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth })
  }, [])

  return (
    <div>
      <div ref={scroller} className="no-scrollbar overflow-x-auto">
        <div className="flex gap-[3px]">
          <div className="mr-1 flex flex-col gap-[3px] pt-4 text-[9px] text-faint">
            {['M', '', 'W', '', 'F', '', 'S'].map((d, i) => (
              <div key={i} className="flex h-[13px] items-center">
                {d}
              </div>
            ))}
          </div>
          {weeks.map((w) => {
            const first = fromKey(w[0])
            const showMonth = first.getDate() <= 7
            return (
              <div key={w[0]} className="flex flex-col gap-[3px]">
                <div className="h-[13px] whitespace-nowrap text-[9px] text-faint">{showMonth ? format(first, 'MMM') : ''}</div>
                {w.map((d) => {
                  const s = dailyScore(scoring, d)
                  return (
                    <button
                      key={d}
                      onClick={() => onSelect(d)}
                      onPointerEnter={() => setHover({ d, s })}
                      onFocus={() => setHover({ d, s })}
                      aria-label={`${format(fromKey(d), 'EEEE d MMMM yyyy')}: ${s.score === null ? 'no data' : pct(s.score)}`}
                      className="h-[13px] w-[13px] rounded-[3px]"
                      style={cellStyle(s.score, false)}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tabular mt-2 h-4 text-xs text-muted">
        {hover ? `${format(fromKey(hover.d), 'EEE d MMM yyyy')} · ${hover.s.score === null ? 'no data' : `${pct(hover.s.score)} (${hover.s.done}/${hover.s.total})`}` : 'Hover or tap a day'}
      </div>
    </div>
  )
}

function DaySheet({ day, onClose }: { day: DayKey | null; onClose: () => void }) {
  const { allHabits, allTargets, scoring, notes } = useAppData()
  if (!day) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const s = dailyScore(scoring, day)
  const targetName = new Map(allTargets.map((t) => [t.id, t.title]))
  const daily = allHabits.filter((h) => h.frequency === 'daily' && isActiveOn(scoring, h, day))
  const periodic = allHabits.filter((h) => h.frequency !== 'daily' && countOn(scoring, h.id, day) > 0)
  const note = notes.find((n) => n.date === day)
  return (
    <Sheet open onClose={onClose} title={format(fromKey(day), 'EEEE d MMMM yyyy')}>
      <div className="mb-4 flex items-center gap-3">
        <span className="tabular rounded-xl px-3 py-1.5 text-lg font-bold text-[#10121f]" style={{ background: s.score === null ? 'var(--neutral-cell)' : scoreColor(s.score) }}>
          {pct(s.score)}
        </span>
        <span className="text-sm text-muted">{s.total ? `${s.done} of ${s.total} daily habits` : 'No daily habits were active'}</span>
      </div>
      {daily.length > 0 && (
        <ul className="glass mb-4 overflow-hidden rounded-2xl">
          {daily.map((h, i) => {
            const done = doneOn(scoring, h, day)
            const n = countOn(scoring, h.id, day)
            const need = targetOf(h)
            return (
              <li key={h.id} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-hairline' : ''}`}>
                <span className={`grid h-6 w-6 place-items-center rounded-full ${done ? 'bg-accent text-on-accent' : 'border border-[var(--faint)] text-faint'}`}>
                  {done ? <CheckIcon size={14} strokeWidth={3} /> : <CloseIcon size={12} />}
                </span>
                <span className="flex-1 text-[15px]">
                  {h.title}
                  {h.archived && <span className="ml-1 text-xs text-faint">(archived)</span>}
                </span>
                {need > 1 && (
                  <span className="tabular text-xs text-muted">
                    {Math.min(n, need)}/{need}
                  </span>
                )}
                <span className="text-xs text-faint">{targetName.get(h.targetId)}</span>
              </li>
            )
          })}
        </ul>
      )}
      {periodic.length > 0 && (
        <div className="mb-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">Weekly & monthly ticks</h3>
          <ul className="flex flex-wrap gap-2">
            {periodic.map((h) => (
              <li key={h.id} className="tile flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm">
                <FreqBadge frequency={h.frequency} /> {h.title}
                {countOn(scoring, h.id, day) > 1 && <span className="tabular text-muted">×{countOn(scoring, h.id, day)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">Reflection</h3>
      {note?.wentWell || note?.improve || note?.grateful?.some(Boolean) || note?.reflection ? (
        <dl className="flex flex-col gap-3 text-[15px] leading-relaxed">
          {note.wentWell && (
            <div>
              <dt className="text-xs font-medium text-muted">What went well</dt>
              <dd className="whitespace-pre-line">{note.wentWell}</dd>
            </div>
          )}
          {note.improve && (
            <div>
              <dt className="text-xs font-medium text-muted">Improve tomorrow</dt>
              <dd className="whitespace-pre-line">{note.improve}</dd>
            </div>
          )}
          {note.grateful?.some(Boolean) && (
            <div>
              <dt className="text-xs font-medium text-muted">Grateful for</dt>
              <dd>
                <ol className="list-decimal pl-5">
                  {note.grateful.filter(Boolean).map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ol>
              </dd>
            </div>
          )}
          {note.reflection && (
            <div>
              <dt className="text-xs font-medium text-muted">Notes</dt>
              <dd className="whitespace-pre-line">{note.reflection}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-[15px] text-faint">No reflection written.</p>
      )}
    </Sheet>
  )
}

// ── Weekly review ──────────────────────────────────────────────────────

function WeeklyReview() {
  const { targets, scoring, today } = useAppData()
  const from = windowFrom(today, 7)
  const rated = targets
    .map((t) => ({ t, r: targetRate(scoring, t.id, from, today, today) }))
    .filter((x): x is { t: (typeof targets)[number]; r: number } => x.r !== null)
    .sort((a, b) => b.r - a.r)
  const best = rated[0]
  const weakest = rated.length > 1 && rated[rated.length - 1].r < rated[0].r ? rated[rated.length - 1] : undefined
  const missed = mostMissed(scoring, from, today, today)
  const rows = [
    { k: 'Strongest target', v: best ? best.t.title : '—', s: best?.r },
    { k: 'Needs attention', v: weakest ? weakest.t.title : '—', s: weakest?.r },
    { k: 'Most-missed habit', v: missed ? missed.habit.title : 'Nothing missed', note: missed ? `missed ${missed.missed} of ${missed.total} days` : undefined },
  ]
  return (
    <Card>
      <h2 className="text-[17px] font-semibold">This week</h2>
      <p className="mb-3 text-xs text-muted">Last 7 days, {format(fromKey(from), 'd MMM')} – {format(fromKey(today), 'd MMM')}</p>
      <div className="flex flex-col divide-y divide-[var(--hairline)]">
        {rows.map((r) => (
          <div key={r.k} className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-sm text-muted">{r.k}</span>
            <span className="flex min-w-0 items-center gap-2 text-right">
              <span className="truncate text-[15px] font-semibold">{r.v}</span>
              {r.s !== undefined && (
                <span className="tabular flex items-center gap-1 text-xs text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: scoreColor(r.s) }} />
                  {pct(r.s)}
                </span>
              )}
              {r.note && <span className="text-xs text-muted">{r.note}</span>}
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}

// ── Per-target breakdown ───────────────────────────────────────────────

function TargetBreakdown() {
  const { targets, scoring, today, settings } = useAppData()
  const [range, setRange] = useState<7 | 30 | 90>(30)
  const rows = targets.map((t) => ({ t, r: targetRate(scoring, t.id, windowFrom(today, range), today, today) }))
  const daysOfData = settings.startedOn ? diffDays(today, settings.startedOn) + 1 : 0
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">By target</h2>
        <div className="w-40 shrink-0">
          <Segmented
            id="target-range"
            value={range}
            onChange={setRange}
            options={[
              { value: 7, label: '7d' },
              { value: 30, label: '30d' },
              { value: 90, label: '90d' },
            ]}
          />
        </div>
      </div>
      {daysOfData > 0 && daysOfData < range && (
        <p className="-mt-1 mb-3 text-xs text-muted">
          Based on {daysOfData} {daysOfData === 1 ? 'day' : 'days'} of data so far.
        </p>
      )}
      <div className="flex flex-col gap-3.5">
        {rows.map(({ t, r }) => (
          <div key={t.id} title={`${t.title}: ${pct(r)}`}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="flex min-w-0 items-center gap-2 font-medium">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg" style={{ color: t.color ?? 'var(--accent)', background: t.color ? `color-mix(in oklab, ${t.color} 18%, transparent)` : 'var(--accent-soft)' }}>
                  <NfIcon name={t.icon} size={14} fallback="star" />
                </span>
                <span className="truncate">{t.title}</span>
              </span>
              <span className={`tabular shrink-0 pl-2 ${r === null ? 'text-xs text-faint' : 'text-muted'}`}>{r === null ? 'No data yet' : pct(r)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[var(--hairline)]">
              <motion.div
                className="h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${(r ?? 0) * 100}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                style={{ background: r === null ? 'transparent' : scoreColor(r) }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

// ── Weekly / monthly habits ────────────────────────────────────────────

function PeriodicHabits() {
  const { habits, scoring, today } = useAppData()
  const list = habits.filter((h) => h.frequency !== 'daily')
  return (
    <Card>
      <h2 className="text-[17px] font-semibold">Weekly & monthly habits</h2>
      <p className="mb-4 text-xs text-muted">Current period, and the periods met before it (newest on the right).</p>
      <div className="flex flex-col gap-5">
        {list.map((h) => (
          <PeriodicRow key={h.id} habit={h} history={periodHistory(scoring, h, today, 12)} />
        ))}
      </div>
    </Card>
  )
}

function PeriodicRow({ habit, history }: { habit: Habit; history: ReturnType<typeof periodHistory> }) {
  const current = history[0]
  const past = history.filter((p) => !p.running)
  const met = past.filter((p) => p.met).length
  const unit = habit.frequency === 'weekly' ? 'week' : 'month'
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 truncate font-medium">
          <FreqBadge frequency={habit.frequency} />
          {habit.title}
        </span>
        {current && (
          <span className="tabular shrink-0 text-muted">
            {current.count}/{current.target} this {unit}
          </span>
        )}
      </div>
      {current && (
        <div className="h-2.5 overflow-hidden rounded-full bg-[var(--hairline)]">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(1, current.count / current.target) * 100}%` }}
            style={{ background: current.met ? scoreColor(1) : 'var(--accent)' }}
          />
        </div>
      )}
      {past.length > 0 && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex gap-1">
            {[...past].reverse().map((p) => (
              <span
                key={p.period.start}
                title={`${unit === 'week' ? 'Week of ' + format(fromKey(p.period.start), 'd MMM') : format(fromKey(p.period.start), 'MMMM')}: ${p.count}/${p.target}${p.met ? ' ✓' : ''}`}
                className="grid h-4 w-4 place-items-center rounded-[5px] text-[#10121f]"
                style={{ background: scoreColor(Math.min(1, p.count / p.target), 0.9) }}
              >
                {p.met && <CheckIcon size={10} strokeWidth={3.5} />}
              </span>
            ))}
          </div>
          <span className="tabular shrink-0 text-xs text-muted">
            met {met} of last {past.length}
          </span>
        </div>
      )}
    </div>
  )
}

// ── Top habit streaks ──────────────────────────────────────────────────

function TopStreaks() {
  const { habits, scoring, today, targets } = useAppData()
  const tname = new Map(targets.map((t) => [t.id, t.title]))
  const top = habits
    .map((h) => ({ h, n: habitStreak(scoring, h, today) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
  return (
    <Card>
      <h2 className="mb-3 text-[17px] font-semibold">Top habit streaks</h2>
      {top.length === 0 ? (
        <p className="text-sm text-muted">Streaks appear here once you tick a habit on consecutive days.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {top.map(({ h, n }, i) => (
            <li key={h.id} className="flex items-center gap-3 py-1.5">
              <span className="tabular w-5 text-sm font-semibold text-faint">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{h.title}</span>
                <span className="text-xs text-faint">{tname.get(h.targetId)}</span>
              </span>
              <span className="tabular flex items-center gap-1 text-[15px] font-semibold">
                <FlameIcon size={15} className="text-[oklch(0.75_0.16_55)]" />
                {n}
                <span className="text-xs font-normal text-muted">{h.frequency === 'daily' ? 'd' : h.frequency === 'weekly' ? 'w' : 'mo'}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
