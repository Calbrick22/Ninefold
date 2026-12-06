import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { useAppData } from '../hooks/useAppData'
import { countOn, habitStreak, isActiveOn, periodProgress } from '../lib/scoring'
import { addDaysKey, diffDays, fromKey } from '../lib/dates'
import { scoreColor } from '../lib/color'
import { haptic } from '../lib/haptics'
import { addCount, saveNote, setCount } from '../db/actions'
import type { DayKey, Habit, Target } from '../db/types'
import { Button } from '../components/ui'
import { NfIcon } from '../lib/icons'
import { hueGlass } from '../lib/tint'
import { CheckIcon, ChevronLeft, ChevronRight, FlameIcon, MinusIcon, PlusIcon } from '../components/Icons'

const MAX_BACK = 14

export function CheckInScreen() {
  const { targets, habits, scoring, today, notes } = useAppData()
  const navigate = useNavigate()
  const [date, setDate] = useState<DayKey>(today)
  const [celebrate, setCelebrate] = useState<null | { perfect: boolean }>(null)
  const daysBack = diffDays(today, date)

  // Snap back to the valid range if the day rolls over while open.
  useEffect(() => {
    if (date > today || diffDays(today, date) > MAX_BACK) setDate(today)
  }, [today, date])

  const groups = useMemo(() => {
    const byTarget = new Map<string, Habit[]>()
    for (const h of habits) {
      if (!isActiveOn(scoring, h, date)) continue
      if (!byTarget.has(h.targetId)) byTarget.set(h.targetId, [])
      byTarget.get(h.targetId)!.push(h)
    }
    return targets
      .filter((t) => byTarget.has(t.id))
      .map((t) => {
        const list = byTarget.get(t.id)!
        const open: Habit[] = []
        const met: Habit[] = []
        for (const h of list) {
          if (h.frequency === 'daily') open.push(h)
          else {
            const p = periodProgress(scoring, h, date)
            const before = p.count - countOn(scoring, h.id, date)
            ;(before >= p.target ? met : open).push(h)
          }
        }
        // Daily first, then weekly, then monthly.
        const rank = { daily: 0, weekly: 1, monthly: 2 }
        open.sort((a, b) => rank[a.frequency] - rank[b.frequency] || a.position - b.position)
        return { target: t, open, met }
      })
  }, [habits, targets, scoring, date])

  const all = groups.flatMap((g) => g.open)
  const doneCount = all.filter((h) =>
    h.frequency === 'daily' ? countOn(scoring, h.id, date) > 0 : countOn(scoring, h.id, date) > 0 || periodProgress(scoring, h, date).met,
  ).length
  const total = all.length
  const ratio = total ? doneCount / total : 0
  const metCount = groups.reduce((n, g) => n + g.met.length, 0)

  const finish = async () => {
    await saveNote(date, { doneAt: Date.now() })
    const perfect = total > 0 && doneCount === total
    haptic(perfect ? [12, 60, 12, 60, 30] : [15, 50, 15])
    setCelebrate({ perfect })
    setTimeout(() => navigate('/'), perfect ? 1900 : 1300)
  }

  const label = daysBack === 0 ? 'Tonight' : daysBack === 1 ? 'Last night' : format(fromKey(date), 'EEE d MMM')

  return (
    <div className="mx-auto w-full max-w-xl">
      {/* Sticky header with date navigation and the running counter */}
      <div className="sticky z-20 -mx-4 px-4 pb-3 pt-2" style={{ top: 'env(safe-area-inset-top)' }}>
        <div className="glass-strong rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <button
              aria-label="Previous day"
              disabled={daysBack >= MAX_BACK}
              onClick={() => setDate(addDaysKey(date, -1))}
              className="grid h-11 w-11 place-items-center rounded-full text-muted disabled:opacity-25"
            >
              <ChevronLeft />
            </button>
            <div className="text-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  <div className="text-[17px] font-semibold">{label}</div>
                  <div className="text-xs text-muted">{format(fromKey(date), 'EEEE d MMMM')}</div>
                </motion.div>
              </AnimatePresence>
            </div>
            <button
              aria-label="Next day"
              disabled={daysBack <= 0}
              onClick={() => setDate(addDaysKey(date, 1))}
              className="grid h-11 w-11 place-items-center rounded-full text-muted disabled:opacity-25"
            >
              <ChevronRight />
            </button>
          </div>
          {total > 0 && (
            <div className="mt-3">
              <div className="flex items-baseline justify-between">
                <motion.span className="tabular text-2xl font-bold" animate={{ color: scoreColor(ratio, 1, 0.72) }}>
                  {doneCount} / {total}
                </motion.span>
                <span className="text-sm text-muted">done {daysBack === 0 ? 'tonight' : 'that day'}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--hairline)]">
                <motion.div
                  className="h-full rounded-full"
                  initial={false}
                  animate={{ width: `${ratio * 100}%`, backgroundColor: scoreColor(ratio) }}
                  transition={{ type: 'spring', stiffness: 200, damping: 28 }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {total === 0 && metCount === 0 ? (
        <div className="glass mt-4 rounded-[24px] p-6 text-center">
          <p className="font-semibold">Nothing to check in {daysBack === 0 ? 'tonight' : 'for this day'}</p>
          <p className="mt-1 text-sm text-muted">Add habits to your targets on the Chart tab and they'll appear here.</p>
          <Button className="mt-4" variant="ghost" onClick={() => navigate('/')}>
            Go to chart
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          {groups.map((g, gi) =>
            g.open.length ? <Group key={g.target.id} target={g.target} habits={g.open} date={date} today={today} index={gi} /> : null,
          )}
          {metCount > 0 && <MetSection groups={groups} date={date} />}
        </div>
      )}

      {(total > 0 || metCount > 0) && (
        <>
          <Reflection date={date} initial={notes.find((n) => n.date === date)?.reflection ?? ''} />
          <Button className="mt-4 w-full !min-h-14 text-[17px]" onClick={finish}>
            Done
          </Button>
        </>
      )}

      <Celebration state={celebrate} />
    </div>
  )
}

function Group({ target, habits, date, today, index }: { target: Target; habits: Habit[]; date: DayKey; today: DayKey; index: number }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05, type: 'spring', stiffness: 300, damping: 30 }}>
      <h2 className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted" style={{ color: target.color }}>
        <NfIcon name={target.icon} size={15} fallback="star" className="shrink-0" />
        {target.title}
      </h2>
      <div className="overflow-hidden rounded-[22px]" style={{ ...hueGlass(target.color), WebkitBackdropFilter: 'blur(22px)', backdropFilter: 'blur(22px)' }}>
        {habits.map((h, i) => (
          <div key={h.id} className={i ? 'border-t border-hairline' : ''}>
            {h.frequency === 'daily' ? <DailyRow habit={h} date={date} today={today} /> : <PeriodRow habit={h} date={date} today={today} />}
          </div>
        ))}
      </div>
    </motion.section>
  )
}

function AnimatedCheck({ done, size = 30 }: { done: boolean; size?: number }) {
  return (
    <motion.span
      className="relative grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size }}
      animate={{
        backgroundColor: done ? 'var(--accent)' : 'rgba(0,0,0,0)',
        borderColor: done ? 'var(--accent)' : 'var(--faint)',
        scale: done ? [1, 1.18, 1] : 1,
      }}
      transition={{ duration: 0.35 }}
      initial={false}
    >
      <span className="absolute inset-0 rounded-full border-2" style={{ borderColor: 'inherit' }} />
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <motion.path
          d="m5 12.5 4.5 4.5L19 7.5"
          stroke="var(--on-accent)"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        />
      </svg>
    </motion.span>
  )
}

function Streak({ habit, today }: { habit: Habit; today: DayKey }) {
  const { scoring } = useAppData()
  const n = habitStreak(scoring, habit, today)
  if (!n) return null
  return (
    <span className="tabular flex items-center gap-0.5 text-xs font-semibold text-[oklch(0.75_0.16_55)]">
      <FlameIcon size={13} />
      {n}
    </span>
  )
}

function DailyRow({ habit, date, today }: { habit: Habit; date: DayKey; today: DayKey }) {
  const { scoring } = useAppData()
  const done = countOn(scoring, habit.id, date) > 0
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={() => {
        haptic(done ? 6 : 12)
        void setCount(habit.id, date, done ? 0 : 1)
      }}
      className="flex min-h-[60px] w-full items-center gap-4 px-4 py-3 text-left"
      role="checkbox"
      aria-checked={done}
    >
      <AnimatedCheck done={done} />
      <span className={`flex-1 text-[16px] font-medium transition-opacity ${done ? 'opacity-60' : ''}`}>{habit.title}</span>
      <Streak habit={habit} today={today} />
    </motion.button>
  )
}

function PeriodRow({ habit, date, today }: { habit: Habit; date: DayKey; today: DayKey }) {
  const { scoring } = useAppData()
  const p = periodProgress(scoring, habit, date)
  const tonight = countOn(scoring, habit.id, date)
  const current = p.period.start <= today && p.period.end >= today
  const unit = habit.frequency === 'weekly' ? 'week' : 'month'
  return (
    <div className="flex min-h-[60px] items-center gap-3 px-4 py-3">
      <AnimatedCheck done={p.met} />
      <div className="min-w-0 flex-1">
        <div className={`text-[16px] font-medium ${p.met ? 'opacity-60' : ''}`}>{habit.title}</div>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--hairline)]">
            <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${Math.min(1, p.count / p.target) * 100}%` }} />
          </div>
          <span className="tabular text-xs text-muted">
            {p.count}/{p.target} {current ? 'this' : 'that'} {unit}
          </span>
          <Streak habit={habit} today={today} />
        </div>
      </div>
      {tonight > 0 && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileTap={{ scale: 0.9 }}
          aria-label="Undo one"
          onClick={() => {
            haptic(6)
            void addCount(habit.id, date, -1)
          }}
          className="tile grid h-12 w-12 place-items-center rounded-2xl text-muted"
        >
          <MinusIcon size={18} />
        </motion.button>
      )}
      <motion.button
        whileTap={{ scale: 0.88 }}
        aria-label={`Add one to ${habit.title}`}
        onClick={() => {
          haptic(12)
          void addCount(habit.id, date, 1)
        }}
        className="flex h-12 min-w-12 items-center justify-center gap-0.5 rounded-2xl bg-accent-soft px-3 font-semibold text-accent"
      >
        <PlusIcon size={16} />1
      </motion.button>
    </div>
  )
}

function MetSection({ groups, date }: { groups: { target: Target; met: Habit[] }[]; date: DayKey }) {
  const { scoring } = useAppData()
  const items = groups.flatMap((g) => g.met.map((h) => ({ h, t: g.target })))
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">Already met this period</h2>
      <div className="glass overflow-hidden rounded-[22px] opacity-80">
        {items.map(({ h, t }, i) => {
          const p = periodProgress(scoring, h, date)
          return (
            <div key={h.id} className={`flex min-h-12 items-center gap-3 px-4 py-2.5 ${i ? 'border-t border-hairline' : ''}`}>
              <AnimatedCheck done size={24} />
              <span className="flex-1 text-[15px]">
                {h.title} <span className="text-xs text-faint">· {t.title}</span>
              </span>
              <span className="tabular text-xs text-muted">
                {p.count}/{p.target}
              </span>
              <button aria-label={`Add one more to ${h.title}`} onClick={() => void addCount(h.id, date, 1)} className="grid h-11 w-11 place-items-center rounded-xl text-accent">
                <PlusIcon size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Reflection({ date, initial }: { date: DayKey; initial: string }) {
  const [text, setText] = useState(initial)
  const timer = useRef<number | undefined>(undefined)
  const lastDate = useRef(date)
  useEffect(() => {
    if (lastDate.current !== date) {
      lastDate.current = date
      setText(initial)
    }
  }, [date, initial])
  const onChange = (v: string) => {
    setText(v)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void saveNote(date, { reflection: v.trim() || undefined }), 400)
  }
  return (
    <label className="mt-5 block">
      <span className="mb-2 block px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">Reflection</span>
      <textarea
        rows={2}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => void saveNote(date, { reflection: text.trim() || undefined })}
        placeholder="What went well? What will you change tomorrow?"
        className="field glass resize-none !rounded-[20px]"
        maxLength={280}
      />
    </label>
  )
}

function Celebration({ state }: { state: null | { perfect: boolean } }) {
  const reduce = useReducedMotion()
  const n = state?.perfect ? 28 : 12
  const colors = ['var(--accent)', '#a78bfa', '#fbbf24', '#f472b6', '#60a5fa', '#34d399']
  return (
    <AnimatePresence>
      {state && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-black/30 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="relative grid place-items-center">
            {!reduce &&
              Array.from({ length: n }, (_, i) => {
                const angle = (i / n) * Math.PI * 2
                const dist = (state.perfect ? 150 : 95) * (0.7 + ((i * 37) % 10) / 25)
                return (
                  <motion.span
                    key={i}
                    className="absolute rounded-full"
                    style={{ width: i % 3 ? 8 : 12, height: i % 3 ? 8 : 12, background: colors[i % colors.length] }}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                    animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: [0, 1.2, 0.8], opacity: [1, 1, 0] }}
                    transition={{ duration: state.perfect ? 1.3 : 0.9, ease: [0.2, 0.7, 0.3, 1], delay: 0.1 }}
                  />
                )
              })}
            <motion.div
              className="grid place-items-center rounded-full bg-accent text-on-accent shadow-[0_0_80px_var(--accent)]"
              style={{ width: state.perfect ? 120 : 96, height: state.perfect ? 120 : 96 }}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            >
              <CheckIcon size={state.perfect ? 60 : 48} strokeWidth={2.6} />
            </motion.div>
            <motion.p
              className="absolute top-full mt-6 whitespace-nowrap text-xl font-bold text-white"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              {state.perfect ? 'Perfect night ✦' : 'Checked in'}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
