import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { useAppData } from '../hooks/useAppData'
import { useLongPress } from '../hooks/useLongPress'
import { CELL_OF_POSITION, POSITION_OF_CELL } from '../lib/grid'
import { countOn, dailyScore, habitStreak, overallRate, periodProgress, targetRate, windowFrom } from '../lib/scoring'
import { fromKey } from '../lib/dates'
import { pct, scoreColor, scoreTint } from '../lib/color'
import { moveHabit } from '../db/actions'
import type { Habit, Target } from '../db/types'
import { ProgressRing } from '../components/ProgressRing'
import { EditSheets, type EditState } from '../components/EditSheets'
import { PinchZoom } from '../components/PinchZoom'
import { FreqBadge, PageHeader } from '../components/ui'
import { CheckIcon, ChevronLeft, CollapseIcon, ExpandIcon, FlameIcon, PlusIcon } from '../components/Icons'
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
  const goalRate = useMemo(() => overallRate(scoring, windowFrom(today, 30), today, today), [scoring, today])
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

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader
        subtitle={format(fromKey(today), 'EEEE d MMMM')}
        title={focus ? focus.title : 'Ninefold'}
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
          <div className="h-10">
            <AnimatePresence>
              {focus && (
                <motion.div className="flex items-center justify-between" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                  <button onClick={closeFocus} className="-ml-1 flex min-h-10 items-center gap-1 pr-3 text-sm font-medium text-accent">
                    <ChevronLeft size={18} /> All targets
                  </button>
                  {moving ? (
                    <button onClick={() => setMoving(null)} className="min-h-10 px-2 text-sm font-medium text-muted">
                      Done moving
                    </button>
                  ) : (
                    <span className="text-xs text-faint">Long-press a habit to move it</span>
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
                    onLongPress={(h) => {
                      haptic(15)
                      setMoving(h.id)
                    }}
                  />
                ) : (
                  <Overview
                    key="overview"
                    goalTitle={goal?.title}
                    goalRate={goalRate}
                    targetAt={targetAt}
                    rates={targetRates}
                    onGoal={() => setEdit({ kind: 'goal' })}
                    onTarget={(position, t) => (t ? setFocusId(t.id) : setEdit({ kind: 'target', position }))}
                  />
                )}
              </AnimatePresence>
            </div>
          </LayoutGroup>
        </>
      ) : (
        <FullGrid
          goalTitle={goal?.title}
          goalRate={goalRate}
          targetAt={targetAt}
          habitsOf={habitsOf}
          rates={targetRates}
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

      <EditSheets state={edit} onClose={() => setEdit(null)} goal={goal} />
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
          done ? 'glass text-fg' : 'bg-accent text-on-accent shadow-[0_12px_40px_-12px_var(--accent)]'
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
  goalRate,
  targetAt,
  rates,
  onGoal,
  onTarget,
}: {
  goalTitle?: string
  goalRate: number | null
  targetAt: Map<number, Target>
  rates: Map<string, number | null>
  onGoal: () => void
  onTarget: (position: number, t?: Target) => void
}) {
  return (
    <motion.div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-2.5" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      {Array.from({ length: 9 }, (_, cell) => {
        if (cell === 4) return <GoalCell key="goal" title={goalTitle} rate={goalRate} onClick={onGoal} />
        const position = POSITION_OF_CELL[cell]!
        const t = targetAt.get(position)
        if (!t) return <AddCell key={`empty-${position}`} label="Target" onClick={() => onTarget(position)} index={cell} />
        const rate = rates.get(t.id) ?? null
        return (
          <motion.button
            key={t.id}
            layoutId={`block-${t.id}`}
            transition={spring}
            onClick={() => onTarget(position, t)}
            className="relative flex flex-col justify-between overflow-hidden rounded-[22px] p-3 text-left"
            style={tint(rate)}
            whileTap={{ scale: 0.96 }}
          >
            <Accent color={t.color} />
            <motion.span layout="position" className="line-clamp-3 text-[13.5px] font-semibold leading-tight">
              {t.title}
            </motion.span>
            <motion.span layout="position" className="tabular text-[11px] font-medium text-muted" title="Completion over the last 7 days">
              {pct(rate)} · 7d
            </motion.span>
          </motion.button>
        )
      })}
    </motion.div>
  )
}

function GoalCell({ title, rate, onClick }: { title?: string; rate: number | null; onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      className="glass relative grid place-items-center overflow-hidden rounded-[22px] p-2"
      aria-label={title ? `Goal: ${title}. 30-day consistency ${pct(rate)}` : 'Set your goal'}
    >
      <ProgressRing value={rate} size={200} stroke={7} className="absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)]" />
      <span className="relative flex flex-col items-center px-3 text-center">
        {title ? (
          <>
            <span className="line-clamp-3 text-[12.5px] font-bold leading-tight">{title}</span>
            <span className="tabular mt-1 text-[10.5px] font-medium text-muted">{pct(rate)} · 30d</span>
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

function Accent({ color }: { color?: string }) {
  if (!color) return null
  return <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" />
}

function tint(rate: number | null): React.CSSProperties {
  if (rate === null) return { background: 'var(--cell)', border: '1px solid var(--hairline)' }
  return {
    background: `linear-gradient(160deg, ${scoreTint(rate, '--tint-a1')}, ${scoreTint(rate, '--tint-a2')})`,
    border: `1px solid ${scoreColor(rate, 0.45)}`,
  }
}

// ── Target block: target + its habits ──────────────────────────────────

function TargetBlock({
  target,
  rate,
  habits,
  moving,
  onEditTarget,
  onHabit,
  onLongPress,
}: {
  target: Target
  rate: number | null
  habits: Map<number, Habit>
  moving: string | null
  onEditTarget: () => void
  onHabit: (position: number, habit?: Habit) => void
  onLongPress: (h: Habit) => void
}) {
  const { scoring, today } = useAppData()
  const movingHabit = moving ? [...habits.values()].find((h) => h.id === moving) : undefined
  return (
    <motion.div
      layoutId={`block-${target.id}`}
      transition={spring}
      className="absolute inset-0 rounded-[26px] p-2"
      style={{ ...tint(rate), borderRadius: 26 }}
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
                className="glass relative flex flex-col items-center justify-center rounded-[18px] p-2 text-center"
              >
                <Accent color={target.color} />
                <span className="line-clamp-3 text-[13px] font-bold leading-tight">{target.title}</span>
                <span className="tabular mt-1 text-[10.5px] text-muted">{pct(rate)} · 7d</span>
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
              doneToday={h.frequency === 'daily' ? countOn(scoring, h.id, today) > 0 : periodProgress(scoring, h, today).met}
              progress={h.frequency === 'daily' ? undefined : periodProgress(scoring, h, today)}
              moving={!!moving}
              picked={movingHabit?.id === h.id}
              onClick={() => onHabit(position, h)}
              onLongPress={() => onLongPress(h)}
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
  doneToday,
  progress,
  moving,
  picked,
  onClick,
  onLongPress,
}: {
  habit: Habit
  index: number
  streak: number
  doneToday: boolean
  progress?: { count: number; target: number }
  moving: boolean
  picked: boolean
  onClick: () => void
  onLongPress: () => void
}) {
  const lp = useLongPress(onLongPress)
  const { consumeClick, ...handlers } = lp
  return (
    <motion.button
      {...handlers}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: picked ? 1.06 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ ...spring, delay: 0.1 + index * 0.03 }}
      onClick={() => {
        if (consumeClick()) return
        onClick()
      }}
      className={`tile relative flex select-none flex-col justify-between overflow-hidden rounded-[18px] p-2.5 text-left [-webkit-touch-callout:none] ${
        moving && !picked ? 'wiggle' : ''
      } ${picked ? 'ring-2 ring-accent' : ''}`}
      aria-label={`${habit.title}, ${habit.frequency}, streak ${streak}${doneToday ? ', done' : ''}`}
    >
      {doneToday && (
        <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-accent text-on-accent">
          <CheckIcon size={11} strokeWidth={3} />
        </span>
      )}
      <span className={`line-clamp-3 text-[12px] font-medium leading-snug ${doneToday ? 'pr-4' : ''}`}>{habit.title}</span>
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
    </motion.button>
  )
}

// ── Full 9×9 grid ──────────────────────────────────────────────────────

function FullGrid({
  goalTitle,
  goalRate,
  targetAt,
  habitsOf,
  rates,
  onEdit,
}: {
  goalTitle?: string
  goalRate: number | null
  targetAt: Map<number, Target>
  habitsOf: Map<string, Map<number, Habit>>
  rates: Map<string, number | null>
  onEdit: (s: EditState) => void
}) {
  const blocks = Array.from({ length: 9 }, (_, block) => {
    const cells: ReactNode[] = []
    if (block === 4) {
      for (let cell = 0; cell < 9; cell++) {
        if (cell === 4) {
          cells.push(
            <MiniCell key={cell} strong onClick={() => onEdit({ kind: 'goal' })} style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent)' }}>
              {goalTitle || '+ Goal'}
              <span className="tabular block text-[0.8em] text-muted">{pct(goalRate)}</span>
            </MiniCell>,
          )
          continue
        }
        const p = POSITION_OF_CELL[cell]!
        const t = targetAt.get(p)
        cells.push(
          t ? (
            <MiniCell key={cell} strong style={tint(rates.get(t.id) ?? null)} onClick={() => onEdit({ kind: 'target', position: p, target: t })}>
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
            <MiniCell key={cell} strong style={tint(rates.get(t.id) ?? null)} onClick={() => onEdit({ kind: 'target', position: tp, target: t })}>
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
      <div key={block} className={`grid grid-cols-3 grid-rows-3 gap-[2px] rounded-lg p-[2px] ${block === 4 ? 'bg-accent-soft' : ''}`}>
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
      <span className="line-clamp-4 hyphens-auto break-words">{children}</span>
    </button>
  )
}
