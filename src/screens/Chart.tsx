import { AnimatePresence, LayoutGroup, animate, motion, useReducedMotion } from 'framer-motion'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { useAppData } from '../hooks/useAppData'
import { useLongPress } from '../hooks/useLongPress'
import { CELL_OF_POSITION, POSITION_OF_CELL } from '../lib/grid'
import { countOn, dailyScore, doneOn, habitStreak, lastDays, overallRate, periodProgress, targetOf, targetRate, targetToday, windowFrom } from '../lib/scoring'
import { fromKey } from '../lib/dates'
import { pct } from '../lib/color'
import { hueGlass, hueOrAccent } from '../lib/tint'
import { NfIcon } from '../lib/icons'
import { Rings } from '../components/Rings'
import { moveHabit, setCount } from '../db/actions'
import { Ripples, type RippleItem } from '../components/Ripple'
import type { Habit, Target } from '../db/types'
import { ProgressRing } from '../components/ProgressRing'
import { EditSheets, type EditState } from '../components/EditSheets'
import { PinchZoom } from '../components/PinchZoom'
import { BrandMark, FreqBadge, PageHeader } from '../components/ui'
import { useBackHandler } from '../lib/back'
import { CheckIcon, ChevronLeft, CollapseIcon, ExpandIcon, FlameIcon, PencilIcon, PlusIcon } from '../components/Icons'
import { haptic } from '../lib/haptics'

const spring = { type: 'spring', stiffness: 320, damping: 32 } as const

export function ChartScreen() {
  const { goal, targets, habits, scoring, today, notes, settings } = useAppData()
  const [mode, setMode] = useState<'overview' | 'full'>('overview')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [edit, setEdit] = useState<EditState>(null)
  const [moving, setMoving] = useState<string | null>(null)

  const from7 = windowFrom(today, 7)
  const targetRates = useMemo(
    () => new Map(targets.map((t) => [t.id, targetRate(scoring, t.id, from7, today, today)])),
    [targets, scoring, from7, today],
  )
  // Overall habit health: every habit's completion over the rolling last 7 days.
  const goalRate = useMemo(() => overallRate(scoring, from7, today, today), [scoring, from7, today])
  const todayRates = useMemo(
    () => new Map(targets.map((t) => [t.id, targetToday(scoring, t.id, today)])),
    [targets, scoring, today],
  )
  const targetAt = useMemo(() => new Map(targets.map((t) => [t.position, t])), [targets])
  const habitsOf = useMemo(() => {
    const m = new Map<string, Map<number, Habit>>()
    for (const h of habits) {
      if (!m.has(h.targetId)) m.set(h.targetId, new Map())
      m.get(h.targetId)!.set(h.position, h)
    }
    return m
  }, [habits])

  const focus = targets.find((t) => t.id === focusId) ?? null
  const doneTonight = !!notes.find((n) => n.date === today)?.doneAt
  const tonight = dailyScore(scoring, today)
  const lastBackup = settings.lastExportAt
  const needsBackup =
    habits.length > 0 &&
    (lastBackup ? Date.now() - lastBackup > 30 * 864e5 : !!settings.startedOn && today > settings.startedOn && Date.now() - fromKey(settings.startedOn).getTime() > 30 * 864e5)

  const closeFocus = () => {
    setFocusId(null)
    setMoving(null)
  }

  // Android back: leave "move" mode, then the zoomed-in target, then the 9×9 view.
  useBackHandler(() => {
    if (moving) return setMoving(null), true
    if (focusId) return closeFocus(), true
    if (mode === 'full') return setMode('overview'), true
    return false
  })

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader
        subtitle={format(fromKey(today), 'EEEE d MMMM')}
        title={
          focus ? (
            focus.title
          ) : (
            <span className="flex items-center gap-2.5">
              <BrandMark size={22} />
              Ninefold
            </span>
          )
        }
        right={
          <button
            onClick={() => {
              setMode(mode === 'overview' ? 'full' : 'overview')
              closeFocus()
            }}
            className="glass flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium"
            aria-label={mode === 'overview' ? 'Show full 9×9 grid' : 'Show overview'}
          >
            {mode === 'overview' ? <ExpandIcon size={17} /> : <CollapseIcon size={17} />}
            {mode === 'overview' ? '9×9' : '3×3'}
          </button>
        }
      />

      <AnimatePresence>
        {needsBackup && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Link to="/settings" className="glass mb-4 flex items-center justify-between rounded-2xl px-4 py-3 text-sm">
              <span className="text-muted">No backup in 30 days. Your data lives only on this device.</span>
              <span className="shrink-0 pl-3 font-semibold text-accent">Export</span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {mode === 'overview' ? (
        <>
          <div className="min-h-12 pb-2">
            <AnimatePresence mode="wait" initial={false}>
              {!focus && goal?.title && (
                <motion.button
                  key="goal-pill"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setEdit({ kind: 'goal' })}
                  className="glass flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-left"
                >
                  <NfIcon name={goal.icon} size={18} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-medium text-muted">Goal</span>
                    <span className="line-clamp-2 text-[14.5px] font-semibold leading-snug">{goal.title}</span>
                  </span>
                  <PencilIcon size={15} className="shrink-0 text-faint" />
                </motion.button>
              )}
              {focus && (
                <motion.div key="focus-bar" className="flex min-h-11 items-center justify-between" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                  <button onClick={closeFocus} className="-ml-1 flex min-h-10 items-center gap-1 pr-3 text-sm font-medium text-accent">
                    <ChevronLeft size={18} /> All targets
                  </button>
                  {moving ? (
                    <button onClick={() => setMoving(null)} className="min-h-10 px-2 text-sm font-medium text-muted">
                      Done moving
                    </button>
                  ) : (
                    <span className="text-xs text-faint">Tap to tick off · hold to edit</span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <LayoutGroup>
            <div className="relative aspect-square w-full">
              <AnimatePresence initial={false}>
                {focus ? (
                  <TargetBlock
                    key={`block-${focus.id}`}
                    target={focus}
                    rate={targetRates.get(focus.id) ?? null}
                    todayRate={todayRates.get(focus.id) ?? null}
                    habits={habitsOf.get(focus.id) ?? new Map()}
                    moving={moving}
                    onEditTarget={() => setEdit({ kind: 'target', position: focus.position, target: focus })}
                    onHabit={(position, habit) => {
                      if (moving) {
                        void moveHabit(moving, position)
                        haptic(8)
                        setMoving(null)
                      } else setEdit({ kind: 'habit', targetId: focus.id, position, habit })
                    }}
                    onToggle={(h) => {
                      const n = countOn(scoring, h.id, today)
                      if (h.frequency === 'daily' && targetOf(h) > 1) {
                        // Several times a day: each tap logs one more until the target is met; a tap after that resets.
                        const met = n >= targetOf(h)
                        haptic(met ? 6 : n + 1 >= targetOf(h) ? [10, 40, 14] : 10)
                        void setCount(h.id, today, met ? 0 : n + 1)
                        return
                      }
                      haptic(n > 0 ? 6 : [10, 40, 14])
                      void setCount(h.id, today, n > 0 ? 0 : 1)
                    }}
                    onLongPress={(h) => {
                      haptic(15)
                      setEdit({ kind: 'habit', targetId: h.targetId, position: h.position, habit: h })
                    }}
                  />
                ) : (
                  <Overview
                    key="overview"
                    goalTitle={goal?.title}
                    goalIcon={goal?.icon}
                    goalRate={goalRate}
                    targetAt={targetAt}
                    rates={targetRates}
                    todayRates={todayRates}
                    onGoal={() => setEdit({ kind: 'goal' })}
                    onTarget={(position, t) => (t ? setFocusId(t.id) : setEdit({ kind: 'target', position }))}
                  />
                )}
              </AnimatePresence>
            </div>
          </LayoutGroup>
          {targets.length > 0 && <RingKey />}
        </>
      ) : (
        <FullGrid
          goalTitle={goal?.title}
          goalIcon={goal?.icon}
          goalRate={goalRate}
          targetAt={targetAt}
          habitsOf={habitsOf}
          onEdit={setEdit}
        />
      )}

      {habits.length > 0 && (
        <CheckInButton done={doneTonight} doneCount={tonight.done} total={tonight.total} />
      )}
      {!goal?.title && (
        <p className="mt-5 text-center text-sm text-muted">Tap the centre to set your goal, then add up to eight targets around it.</p>
      )}
      {goal?.title && targets.length > 0 && habits.length === 0 && (
        <p className="mt-5 text-center text-sm text-muted">Tap a target to open it and add the habits that build it.</p>
      )}

      <EditSheets
        state={edit}
        onClose={() => setEdit(null)}
        goal={goal}
        onMoveHabit={(h) => {
          setEdit(null)
          setMoving(h.id)
        }}
      />
    </div>
  )
}

function CheckInButton({ done, doneCount, total }: { done: boolean; doneCount: number; total: number }) {
  return (
    <Link to="/checkin" className="relative mt-6 block">
      {!done && <span className="pulse-ring absolute inset-0 rounded-[24px]" aria-hidden="true" />}
      <motion.div
        whileTap={{ scale: 0.97 }}
        className={`relative flex min-h-[68px] items-center justify-between rounded-[24px] px-6 ${
          done ? 'glass text-fg' : 'bg-accent text-on-accent'
        }`}
      >
        <span className="flex items-center gap-3">
          <span className={`grid h-9 w-9 place-items-center rounded-full ${done ? 'bg-accent-soft text-accent' : 'bg-black/10'}`}>
            <CheckIcon size={20} />
          </span>
          <span className="text-left">
            <span className="block text-[17px] font-semibold">{done ? 'Checked in tonight' : 'Check in'}</span>
            <span className={`block text-xs ${done ? 'text-muted' : 'opacity-75'}`}>{done ? 'Tap to review or change' : 'Under a minute, before bed'}</span>
          </span>
        </span>
        {total > 0 && (
          <span className="tabular text-lg font-semibold">
            {doneCount}/{total}
          </span>
        )}
      </motion.div>
    </Link>
  )
}

// ── Overview: goal + 8 targets ─────────────────────────────────────────

function Overview({
  goalTitle,
  goalIcon,
  goalRate,
  targetAt,
  rates,
  todayRates,
  onGoal,
  onTarget,
}: {
  goalTitle?: string
  goalIcon?: string
  goalRate: number | null
  targetAt: Map<number, Target>
  rates: Map<string, number | null>
  todayRates: Map<string, number | null>
  onGoal: () => void
  onTarget: (position: number, t?: Target) => void
}) {
  return (
    <motion.div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-2.5" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      {Array.from({ length: 9 }, (_, cell) => {
        if (cell === 4) return <GoalCell key="goal" title={goalTitle} icon={goalIcon} rate={goalRate} onClick={onGoal} />
        const position = POSITION_OF_CELL[cell]!
        const t = targetAt.get(position)
        if (!t) return <AddCell key={`empty-${position}`} label="Target" onClick={() => onTarget(position)} index={cell} />
        const rate = rates.get(t.id) ?? null
        const todayRate = todayRates.get(t.id) ?? null
        return (
          <motion.button
            key={t.id}
            layoutId={`block-${t.id}`}
            transition={spring}
            onClick={() => onTarget(position, t)}
            className="relative flex flex-col justify-between overflow-hidden rounded-[22px] p-2.5 text-left"
            style={hueGlass(t.color)}
            whileTap={{ scale: 0.96 }}
            aria-label={`${t.title}: today ${pct(todayRate)}, last 7 days ${pct(rate)}`}
          >
            <motion.span layout="position" className="flex items-start justify-between">
              <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ color: hueOrAccent(t.color), background: 'var(--cell)' }}>
                <NfIcon name={t.icon} size={17} fallback="star" />
              </span>
              <TargetRings today={todayRate} week={rate} color={t.color} />
            </motion.span>
            <motion.span layout="position" className="min-w-0">
              <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{t.title}</span>
              <span className="tabular mt-0.5 block text-[10.5px] font-medium text-muted">{pct(rate)} · 7d</span>
            </motion.span>
          </motion.button>
        )
      })}
    </motion.div>
  )
}

function TargetRings({ today, week, color, size = 38 }: { today: number | null; week: number | null; color?: string; size?: number }) {
  return (
    <Rings
      size={size}
      stroke={size > 44 ? 6 : 4.5}
      rings={[
        { value: today, color: hueOrAccent(color), label: 'Today' },
        { value: week, label: 'Last 7 days' },
      ]}
    />
  )
}

function RingKey() {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted">
      <span className="flex items-center gap-1.5">
        <svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="none" stroke="var(--accent)" strokeWidth="2.5" /></svg>
        Outer ring: today
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="12" height="12" aria-hidden="true">
          <defs><linearGradient id="rk" x1="0" x2="1"><stop offset="0" stopColor="oklch(0.68 0.19 25)" /><stop offset="1" stopColor="oklch(0.68 0.17 150)" /></linearGradient></defs>
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="url(#rk)" strokeWidth="2.5" />
        </svg>
        Inner ring &amp; centre: last 7 days
      </span>
    </div>
  )
}

function GoalCell({ title, icon, rate, onClick }: { title?: string; icon?: string; rate: number | null; onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      className="glass relative grid place-items-center overflow-hidden rounded-[22px] p-2"
      aria-label={title ? `Goal: ${title}. Habit health over the last 7 days ${pct(rate)}` : 'Set your goal'}
    >
      <ProgressRing value={rate} size={200} stroke={8} className="absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)]" />
      <span className="relative flex flex-col items-center px-3 text-center">
        {title ? (
          <>
            <NfIcon name={icon} size={30} className="text-accent" />
            <span className="tabular mt-1.5 text-[17px] font-bold leading-none">{pct(rate)}</span>
            <span className="mt-0.5 text-[10.5px] font-medium text-muted">7-day health</span>
          </>
        ) : (
          <>
            <PlusIcon size={20} className="text-accent" />
            <span className="mt-1 text-[12px] font-semibold text-accent">Set goal</span>
          </>
        )}
      </span>
    </motion.button>
  )
}

function AddCell({ label, onClick, index = 0, wiggle }: { label: string; onClick: () => void; index?: number; wiggle?: boolean }) {
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ ...spring, delay: index * 0.02 }}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      className={`flex flex-col items-center justify-center gap-1 rounded-[22px] border border-dashed border-[var(--faint)] text-faint ${wiggle ? 'border-accent text-accent' : ''}`}
    >
      <PlusIcon size={18} />
      <span className="text-[11px] font-medium">{label}</span>
    </motion.button>
  )
}

// ── Target block: target + its habits ──────────────────────────────────

function TargetBlock({
  target,
  rate,
  todayRate,
  habits,
  moving,
  onEditTarget,
  onHabit,
  onToggle,
  onLongPress,
}: {
  target: Target
  rate: number | null
  todayRate: number | null
  habits: Map<number, Habit>
  moving: string | null
  onEditTarget: () => void
  onHabit: (position: number, habit?: Habit) => void
  onToggle: (h: Habit) => void
  onLongPress: (h: Habit) => void
}) {
  const { scoring, today } = useAppData()
  const movingHabit = moving ? [...habits.values()].find((h) => h.id === moving) : undefined
  return (
    <motion.div
      layoutId={`block-${target.id}`}
      transition={spring}
      className="absolute inset-0 rounded-[26px] p-2"
      style={{ ...hueGlass(target.color), borderRadius: 26 }}
    >
      <motion.div
        className="grid h-full w-full grid-cols-3 grid-rows-3 gap-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 0.12, duration: 0.25 } }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
      >
        {Array.from({ length: 9 }, (_, cell) => {
          if (cell === 4) {
            return (
              <motion.button
                key="centre"
                onClick={onEditTarget}
                whileTap={{ scale: 0.96 }}
                className="relative flex flex-col items-center justify-center rounded-[18px] p-2 text-center"
                style={hueGlass(target.color, true)}
                aria-label={`Edit ${target.title}`}
              >
                <span className="relative grid place-items-center">
                  <TargetRings today={todayRate} week={rate} color={target.color} size={50} />
                  <NfIcon name={target.icon} size={18} fallback="star" className="absolute" />
                </span>
                <span className="mt-1 line-clamp-2 text-[12px] font-bold leading-tight">{target.title}</span>
                <span className="tabular text-[10px] text-muted">{pct(rate)} · 7d</span>
              </motion.button>
            )
          }
          const position = POSITION_OF_CELL[cell]!
          const h = habits.get(position)
          const order = CELL_OF_POSITION.indexOf(cell as (typeof CELL_OF_POSITION)[number])
          if (!h) return <AddCell key={`add-${position}`} label={moving ? 'Move here' : 'Habit'} onClick={() => onHabit(position)} index={order} wiggle={!!moving} />
          return (
            <HabitCell
              key={h.id}
              habit={h}
              index={order}
              streak={habitStreak(scoring, h, today)}
              week={h.frequency === 'daily' ? lastDays(scoring, h, today) : undefined}
              color={target.color}
              ticked={h.frequency === 'daily' ? doneOn(scoring, h, today) : countOn(scoring, h.id, today) > 0}
              partial={h.frequency === 'daily' && countOn(scoring, h.id, today) > 0 && !doneOn(scoring, h, today)}
              periodMet={h.frequency !== 'daily' && periodProgress(scoring, h, today).met}
              progress={h.frequency === 'daily' && targetOf(h) === 1 ? undefined : periodProgress(scoring, h, today)}
              moving={!!moving}
              picked={movingHabit?.id === h.id}
              onTap={() => (moving ? onHabit(position, h) : onToggle(h))}
              onLongPress={() => !moving && onLongPress(h)}
            />
          )
        })}
      </motion.div>
    </motion.div>
  )
}

function HabitCell({
  habit,
  index,
  streak,
  week,
  color,
  ticked,
  partial = false,
  periodMet,
  progress,
  moving,
  picked,
  onTap,
  onLongPress,
}: {
  habit: Habit
  index: number
  streak: number
  week?: (boolean | null)[]
  color?: string
  /** Ticked off today (for several-times-a-day habits: today's target reached). */
  ticked: boolean
  /** Several-times-a-day habit with some, but not all, of today's ticks. */
  partial?: boolean
  /** Weekly/monthly target already met this period. */
  periodMet: boolean
  progress?: { count: number; target: number }
  moving: boolean
  picked: boolean
  onTap: () => void
  onLongPress: () => void
}) {
  const lp = useLongPress(onLongPress)
  const { consumeClick, ...handlers } = lp
  const reduce = useReducedMotion()
  const ref = useRef<HTMLButtonElement>(null)
  const [ripples, setRipples] = useState<RippleItem[]>([])
  const nextId = useRef(0)
  const hue = hueOrAccent(color)
  // Ripples need a real colour (CSS vars don't work inside color-mix gradients on all browsers).
  const rippleColor = color ?? 'oklch(0.82 0.12 182)'

  const tap = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (consumeClick()) return
    if (!moving && !ticked && ref.current && !reduce) {
      const r = ref.current.getBoundingClientRect()
      // Keyboard activation has no pointer position: ripple from the centre.
      const x = e.clientX || e.clientY ? e.clientX - r.left : r.width / 2
      const y = e.clientX || e.clientY ? e.clientY - r.top : r.height / 2
      const id = nextId.current++
      setRipples((rs) => [...rs, { id, x, y, diag: Math.hypot(r.width, r.height) }])
      window.setTimeout(() => setRipples((rs) => rs.filter((q) => q.id !== id)), 1500)
      animate(ref.current, { scale: [0.93, 1.045, 1] }, { duration: 0.45, ease: 'easeOut' })
    } else if (!moving && ticked && ref.current && !reduce) {
      animate(ref.current, { scale: [0.96, 1] }, { duration: 0.25 })
    }
    onTap()
  }

  const done = ticked || periodMet
  return (
    <motion.button
      ref={ref}
      {...handlers}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: picked ? 1.06 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ ...spring, delay: 0.1 + index * 0.03 }}
      whileTap={moving ? undefined : { scale: 0.95 }}
      onClick={tap}
      role={moving ? undefined : 'checkbox'}
      aria-checked={moving ? undefined : partial ? 'mixed' : ticked}
      className={`tile relative flex select-none flex-col justify-between rounded-[18px] p-2 text-left [-webkit-touch-callout:none] ${
        moving && !picked ? 'wiggle' : ''
      } ${picked ? 'ring-2 ring-accent' : ''} ${ripples.length ? 'z-10' : ''}`}
      style={{
        backgroundColor: ticked
          ? `color-mix(in oklab, ${hue} var(--hue-a1), transparent)`
          : partial
            ? `color-mix(in oklab, ${hue} var(--hue-a2), transparent)`
            : undefined,
        borderColor: ticked ? `color-mix(in oklab, ${hue} 65%, transparent)` : partial ? `color-mix(in oklab, ${hue} 35%, transparent)` : undefined,
        boxShadow: ticked ? `0 8px 24px -14px ${hue}` : undefined,
        transition: 'background-color 0.45s ease, border-color 0.45s ease, box-shadow 0.45s ease',
      }}
      aria-label={`${habit.title}, ${habit.frequency}, streak ${streak}. ${
        ticked
          ? 'Done today, tap to undo'
          : progress && habit.frequency === 'daily'
            ? `${progress.count} of ${progress.target} today, tap to add one`
            : 'Tap to tick off today'
      }`}
    >
      <Ripples items={ripples} color={rippleColor} />
      <AnimatePresence>
        {done && (
          <motion.span
            initial={reduce ? false : { scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22, delay: ticked ? 0.08 : 0 }}
            className="absolute right-2 top-2 grid h-[18px] w-[18px] place-items-center rounded-full text-[#10121f]"
            style={{ background: ticked ? hue : 'var(--hairline)', color: ticked ? '#10121f' : 'var(--muted)' }}
          >
            <CheckIcon size={12} strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
      <span className={`relative line-clamp-3 text-[12px] font-medium leading-snug ${done ? 'pr-5' : ''}`}>{habit.title}</span>
      <span className="relative flex flex-col gap-1.5">
        {week ? (
          <span className="flex gap-[3px]" aria-label={`Last 7 days: ${week.filter(Boolean).length} done`}>
            {week.map((d, i) => (
              <span
                key={i}
                className="h-[5px] flex-1 rounded-full transition-colors duration-500"
                style={{ background: d === null ? 'transparent' : d ? hue : 'var(--hairline)', border: d === null ? '1px dashed var(--hairline)' : undefined }}
              />
            ))}
          </span>
        ) : (
          progress && (
            <span className="h-[5px] overflow-hidden rounded-full bg-[var(--hairline)]">
              <motion.span
                className="block h-full rounded-full"
                initial={false}
                animate={{ width: `${Math.min(1, progress.count / progress.target) * 100}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 26 }}
                style={{ background: hue }}
              />
            </span>
          )
        )}
        <span className="flex items-center gap-1.5">
          <FreqBadge frequency={habit.frequency} />
          {progress && (
            <span className="tabular text-[10px] text-muted">
              {Math.min(progress.count, progress.target)}/{progress.target}
            </span>
          )}
          {streak > 0 && (
            <span className="tabular ml-auto flex items-center text-[10px] font-semibold text-[oklch(0.75_0.16_55)]" title={`${streak} ${habit.frequency === 'daily' ? 'day' : habit.frequency === 'weekly' ? 'week' : 'month'} streak`}>
              <FlameIcon size={11} />
              {streak}
            </span>
          )}
        </span>
      </span>
    </motion.button>
  )
}

// ── Full 9×9 grid ──────────────────────────────────────────────────────

function FullGrid({
  goalTitle,
  goalIcon,
  goalRate,
  targetAt,
  habitsOf,
  onEdit,
}: {
  goalTitle?: string
  goalIcon?: string
  goalRate: number | null
  targetAt: Map<number, Target>
  habitsOf: Map<string, Map<number, Habit>>
  onEdit: (s: EditState) => void
}) {
  const blocks = Array.from({ length: 9 }, (_, block) => {
    const cells: ReactNode[] = []
    const blockTarget = block === 4 ? undefined : targetAt.get(POSITION_OF_CELL[block]!)
    if (block === 4) {
      for (let cell = 0; cell < 9; cell++) {
        if (cell === 4) {
          cells.push(
            <MiniCell key={cell} strong onClick={() => onEdit({ kind: 'goal' })} style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent)' }}>
              {goalTitle ? <NfIcon name={goalIcon} size={14} className="mx-auto text-accent" /> : '+ Goal'}
              <span className="tabular block text-[0.9em] text-muted">{pct(goalRate)}</span>
            </MiniCell>,
          )
          continue
        }
        const p = POSITION_OF_CELL[cell]!
        const t = targetAt.get(p)
        cells.push(
          t ? (
            <MiniCell key={cell} strong style={hueGlass(t.color)} onClick={() => onEdit({ kind: 'target', position: p, target: t })}>
              {t.title}
            </MiniCell>
          ) : (
            <MiniCell key={cell} empty onClick={() => onEdit({ kind: 'target', position: p })}>
              +
            </MiniCell>
          ),
        )
      }
    } else {
      const tp = POSITION_OF_CELL[block]!
      const t = targetAt.get(tp)
      for (let cell = 0; cell < 9; cell++) {
        if (!t) {
          cells.push(<div key={cell} className="rounded-md bg-[var(--neutral-cell)] opacity-40" />)
          continue
        }
        if (cell === 4) {
          cells.push(
            <MiniCell key={cell} strong style={hueGlass(t.color, true)} onClick={() => onEdit({ kind: 'target', position: tp, target: t })}>
              <NfIcon name={t.icon} size={11} fallback="star" className="mx-auto mb-[1px]" />
              {t.title}
            </MiniCell>,
          )
          continue
        }
        const hp = POSITION_OF_CELL[cell]!
        const h = habitsOf.get(t.id)?.get(hp)
        cells.push(
          h ? (
            <MiniCell key={cell} onClick={() => onEdit({ kind: 'habit', targetId: t.id, position: hp, habit: h })}>
              {h.title}
            </MiniCell>
          ) : (
            <MiniCell key={cell} empty onClick={() => onEdit({ kind: 'habit', targetId: t.id, position: hp })}>
              +
            </MiniCell>
          ),
        )
      }
    }
    return (
      <div
        key={block}
        className="grid grid-cols-3 grid-rows-3 gap-[2px] rounded-lg p-[2px]"
        style={block === 4 ? { background: 'var(--accent-soft)' } : blockTarget?.color ? { background: `color-mix(in oklab, ${blockTarget.color} var(--hue-a2), transparent)` } : undefined}
      >
        {cells}
      </div>
    )
  })

  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
      <PinchZoom className="glass aspect-square w-full rounded-[24px]">
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-1.5 p-1.5">{blocks}</div>
      </PinchZoom>
      <p className="mt-2 text-center text-xs text-faint">Pinch or use + / − to zoom · tap a cell to edit</p>
    </motion.div>
  )
}

/** The 9×9 cells fit about six letters a line: shrink labels with longer words rather than split them. */
function fitLongWords(children: ReactNode): React.CSSProperties | undefined {
  const text = (Array.isArray(children) ? children : [children]).filter((c) => typeof c === 'string').join(' ')
  const longest = Math.max(0, ...text.split(/\s+/).map((w) => w.length))
  return longest > 6 ? { fontSize: `${Math.max(0.66, 6 / longest).toFixed(2)}em` } : undefined
}

function MiniCell({
  children,
  onClick,
  strong,
  empty,
  style,
}: {
  children: ReactNode
  onClick: () => void
  strong?: boolean
  empty?: boolean
  style?: React.CSSProperties
}) {
  return (
    <button
      onClick={onClick}
      style={style}
      className={`flex items-center justify-center overflow-hidden rounded-md p-[2px] text-center text-[7px] leading-[1.15] sm:text-[9px] ${
        empty ? 'border border-dashed border-hairline text-faint' : strong ? 'font-semibold' : 'tile'
      }`}
    >
      <span className="line-clamp-4 hyphens-auto break-words" style={fitLongWords(children)}>
        {children}
      </span>
    </button>
  )
}
