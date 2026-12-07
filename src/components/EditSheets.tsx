import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'
import { Button, Segmented } from './ui'
import { MinusIcon, PlusIcon } from './Icons'
import { useFeedback } from './Feedback'
import { TARGET_COLORS, type Frequency, type Goal, type Habit, type Target } from '../db/types'
import { ICON_NAMES, NfIcon } from '../lib/icons'
import { guessGoalIcon, guessIcon, suggestHabits, suggestTargets, type HabitIdea } from '../lib/suggestions'
import { useAppData } from '../hooks/useAppData'
import { SparkIcon } from './Icons'
import { archiveHabit, archiveTarget, deleteHabit, deleteTarget, saveGoal, saveHabit, saveTarget } from '../db/actions'


export type EditState =
  | { kind: 'goal' }
  | { kind: 'target'; position: number; target?: Target }
  | { kind: 'habit'; targetId: string; position: number; habit?: Habit }
  | null

export function EditSheets({
  state,
  onClose,
  goal,
  onMoveHabit,
}: {
  state: EditState
  onClose: () => void
  goal?: Goal
  /** Offered for existing habits: enter move mode on the chart. */
  onMoveHabit?: (h: Habit) => void
}) {
  return (
    <>
      <GoalSheet open={state?.kind === 'goal'} goal={goal} onClose={onClose} />
      <TargetSheet open={state?.kind === 'target'} state={state?.kind === 'target' ? state : undefined} onClose={onClose} />
      <HabitSheet open={state?.kind === 'habit'} state={state?.kind === 'habit' ? state : undefined} onClose={onClose} onMove={onMoveHabit} />
    </>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-[13px] font-medium text-muted">{children}</span>
}

function GoalSheet({ open, goal, onClose }: { open: boolean; goal?: Goal; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [icon, setIcon] = useState<string | undefined>()
  useEffect(() => {
    if (open) {
      setTitle(goal?.title ?? '')
      setDescription(goal?.description ?? '')
      setTargetDate(goal?.targetDate ?? '')
      setIcon(goal?.icon)
    }
  }, [open, goal])

  const save = async () => {
    await saveGoal({ title: title.trim(), description: description.trim() || undefined, targetDate: targetDate || undefined, icon: icon ?? guessGoalIcon(title) ?? 'target' })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Your central goal">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label>
          <Label>Goal</Label>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Run a marathon under 3:30" autoFocus />
        </label>
        <IconPicker value={icon ?? guessGoalIcon(title) ?? 'target'} onChange={setIcon} />
        <label>
          <Label>Why this matters (optional)</Label>
          <textarea className="field min-h-20 resize-none" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="The reason you'll come back to on hard days" />
        </label>
        <label>
          <Label>Target date (optional)</Label>
          <input type="date" className="field" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </label>
        <Button type="submit" disabled={!title.trim()}>
          Save goal
        </Button>
      </form>
    </Sheet>
  )
}

function TargetSheet({
  open,
  state,
  onClose,
}: {
  open: boolean
  state?: { position: number; target?: Target }
  onClose: () => void
}) {
  const { confirm } = useFeedback()
  const { goal, targets } = useAppData()
  const [title, setTitle] = useState('')
  const [color, setColor] = useState<string | undefined>()
  const [icon, setIcon] = useState<string | undefined>()
  useEffect(() => {
    if (open) {
      setTitle(state?.target?.title ?? '')
      const used = new Set(targets.map((t) => t.color))
      setColor(state?.target ? state.target.color : TARGET_COLORS.find((c) => !used.has(c)))
      setIcon(state?.target?.icon)
    }
  }, [open, state]) // eslint-disable-line react-hooks/exhaustive-deps

  const target = state?.target

  const save = async () => {
    if (!state) return
    await saveTarget({ id: target?.id, title: title.trim(), position: state.position, color, icon: icon ?? guessIcon(title) ?? 'star' })
    onClose()
  }
  const archive = async () => {
    if (!target) return
    if (await confirm({ title: 'Archive target?', message: 'It and its habits disappear from the chart and check-in. Their history is kept, and you can restore it in Settings.', confirmLabel: 'Archive' })) {
      await archiveTarget(target.id)
      onClose()
    }
  }
  const remove = async () => {
    if (!target) return
    if (
      await confirm({
        title: `Delete “${target.title}”?`,
        message: 'This permanently deletes the target, all of its habits and their history. This cannot be undone.',
        confirmLabel: 'Delete',
        danger: true,
      })
    ) {
      await deleteTarget(target.id)
      onClose()
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={target ? 'Edit target' : 'New target'}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label>
          <Label>Target</Label>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Endurance, Sleep, Mindset" autoFocus={!target} maxLength={60} />
        </label>
        {!target && !title.trim() && (
          <Suggestions
            label={goal?.title ? 'Ideas for your goal' : 'Ideas'}
            items={suggestTargets(goal?.title ?? '', targets.map((t) => t.title), 6).map((x) => ({ key: x.name, label: x.name, icon: x.icon }))}
            onPick={(x) => {
              setTitle(x.label)
              setIcon(x.icon)
            }}
          />
        )}
        <IconPicker value={icon ?? guessIcon(title) ?? 'star'} onChange={setIcon} color={color} />
        <div>
          <Label>Colour</Label>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setColor(undefined)}
              aria-label="No colour"
              className={`grid h-9 w-9 place-items-center rounded-full border border-hairline text-xs text-muted ${!color ? 'ring-2 ring-[var(--fg)] ring-offset-2 ring-offset-transparent' : ''}`}
            >
              —
            </button>
            {TARGET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                className={`h-9 w-9 rounded-full ${color === c ? 'ring-2 ring-[var(--fg)] ring-offset-2 ring-offset-transparent' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
        <Button type="submit" disabled={!title.trim()}>
          {target ? 'Save' : 'Add target'}
        </Button>
        {target && (
          <div className="flex gap-3">
            <Button type="button" variant="subtle" className="flex-1" onClick={archive}>
              Archive
            </Button>
            <Button type="button" variant="subtle" className="flex-1 !text-[oklch(0.62_0.2_25)]" onClick={remove}>
              Delete
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  )
}

function HabitSheet({
  open,
  state,
  onClose,
  onMove,
}: {
  open: boolean
  state?: { targetId: string; position: number; habit?: Habit }
  onClose: () => void
  onMove?: (h: Habit) => void
}) {
  const { confirm } = useFeedback()
  const [title, setTitle] = useState('')
  const [frequency, setFrequency] = useState<Frequency>('daily')
  const [count, setCount] = useState(1)
  useEffect(() => {
    if (open) {
      setTitle(state?.habit?.title ?? '')
      setFrequency(state?.habit?.frequency ?? 'daily')
      setCount(state?.habit?.targetCount ?? 1)
    }
  }, [open, state])
  const habit = state?.habit
  const { goal, allTargets, allHabits } = useAppData()
  const targetTitle = allTargets.find((t) => t.id === state?.targetId)?.title ?? ''
  const ideas: HabitIdea[] =
    !habit && state ? suggestHabits(targetTitle, goal?.title ?? '', allHabits.filter((h) => h.targetId === state.targetId).map((h) => h.title)) : []

  const save = async () => {
    if (!state) return
    await saveHabit({ id: habit?.id, targetId: state.targetId, position: state.position, title: title.trim(), frequency, targetCount: count })
    onClose()
  }
  const archive = async () => {
    if (!habit) return
    await archiveHabit(habit.id)
    onClose()
  }
  const remove = async () => {
    if (!habit) return
    if (
      await confirm({
        title: `Delete “${habit.title}”?`,
        message: 'This permanently deletes the habit and all of its check-ins. Archive it instead to keep its history.',
        confirmLabel: 'Delete',
        danger: true,
      })
    ) {
      await deleteHabit(habit.id)
      onClose()
    }
  }
  const per = frequency === 'weekly' ? 'week' : 'month'

  return (
    <Sheet open={open} onClose={onClose} title={habit ? 'Edit habit' : 'New habit'}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label>
          <Label>Habit</Label>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Stretch for 10 minutes" autoFocus={!habit} maxLength={80} />
        </label>
        {!habit && !title.trim() && ideas.length > 0 && (
          <Suggestions
            label={`Ideas for ${targetTitle || 'this target'}`}
            items={ideas.map((i) => ({
              key: i.title,
              label: (i.count ?? 1) === 1 && i.frequency === 'daily' ? i.title : `${i.title} · ${i.count ?? 1}×/${i.frequency === 'daily' ? 'day' : i.frequency === 'weekly' ? 'wk' : 'mo'}`,
              idea: i,
            }))}
            onPick={(x) => {
              setTitle(x.idea!.title)
              setFrequency(x.idea!.frequency)
              setCount(x.idea!.count ?? 1)
            }}
          />
        )}
        <div>
          <Label>How often</Label>
          <Segmented
            id="habit-freq"
            value={frequency}
            onChange={(f) => {
              setFrequency(f)
              setCount((c) => Math.min(maxCount(f), c))
            }}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
            ]}
          />
        </div>
        <div className="flex items-center justify-between">
            <span className="text-[15px]">
              <span className="tabular font-semibold">{count}×</span> {frequency === 'daily' ? 'a day' : `per ${per}`}
            </span>
            <div className="flex gap-2">
              <button type="button" aria-label="Fewer" className="tile grid h-11 w-11 place-items-center rounded-xl" onClick={() => setCount((c) => Math.max(1, c - 1))}>
                <MinusIcon size={18} />
              </button>
              <button type="button" aria-label="More" className="tile grid h-11 w-11 place-items-center rounded-xl" onClick={() => setCount((c) => Math.min(maxCount(frequency), c + 1))}>
                <PlusIcon size={18} />
              </button>
            </div>
          </div>
        <Button type="submit" disabled={!title.trim()}>
          {habit ? 'Save' : 'Add habit'}
        </Button>
        {habit && onMove && (
          <Button type="button" variant="subtle" onClick={() => onMove(habit)}>
            Move to another slot
          </Button>
        )}
        {habit && (
          <div className="flex gap-3">
            <Button type="button" variant="subtle" className="flex-1" onClick={archive}>
              Archive
            </Button>
            <Button type="button" variant="subtle" className="flex-1 !text-[oklch(0.62_0.2_25)]" onClick={remove}>
              Delete
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  )
}

/** Upper limit for the times-per-period stepper. */
function maxCount(f: Frequency): number {
  return f === 'daily' ? 12 : f === 'weekly' ? 7 : 31
}

function IconPicker({ value, onChange, color }: { value: string; onChange: (v: string) => void; color?: string }) {
  return (
    <div>
      <Label>Icon</Label>
      <div className="no-scrollbar -mx-1 grid max-h-[124px] grid-cols-8 gap-1.5 overflow-y-auto px-1 py-1">
        {ICON_NAMES.map((n) => {
          const active = n === value
          return (
            <button
              key={n}
              type="button"
              aria-label={`Icon ${n}`}
              aria-pressed={active}
              onClick={() => onChange(n)}
              className={`grid aspect-square place-items-center rounded-xl transition-colors ${active ? 'text-fg' : 'text-muted'}`}
              style={
                active
                  ? { background: color ? `color-mix(in oklab, ${color} 35%, transparent)` : 'var(--accent-soft)', boxShadow: `inset 0 0 0 1.5px ${color ?? 'var(--accent)'}` }
                  : { background: 'var(--cell)' }
              }
            >
              <NfIcon name={n} size={19} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface SuggestionItem {
  key: string
  label: string
  icon?: string
  idea?: HabitIdea
}

function Suggestions({ label, items, onPick }: { label: string; items: SuggestionItem[]; onPick: (x: SuggestionItem) => void }) {
  if (!items.length) return null
  return (
    <div>
      <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-muted">
        <SparkIcon size={13} className="text-accent" /> {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {items.map((x) => (
          <button
            key={x.key}
            type="button"
            onClick={() => onPick(x)}
            className="tile flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium"
          >
            {x.icon && <NfIcon name={x.icon} size={14} className="text-accent" />}
            {x.label}
          </button>
        ))}
      </div>
    </div>
  )
}
