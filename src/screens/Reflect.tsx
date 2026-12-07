import { motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Heart, Sun, TrendingUp } from 'lucide-react'
import { useAppData } from '../hooks/useAppData'
import { saveNote } from '../db/actions'
import { dailyScore } from '../lib/scoring'
import { diffDays, fromKey } from '../lib/dates'
import { scoreColor } from '../lib/color'
import { haptic } from '../lib/haptics'
import { Button } from '../components/ui'
import { Celebration } from '../components/Celebration'
import { ChevronLeft } from '../components/Icons'

interface Answers {
  wentWell: string
  improve: string
  grateful: [string, string, string]
}

const stagger = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.08 + i * 0.07, type: 'spring' as const, stiffness: 280, damping: 28 },
})

/** Evening review shown after the check-in: what went well, what to improve, and three gratitudes. */
export function ReflectScreen() {
  const { date = '' } = useParams()
  const { today, notes, scoring } = useAppData()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as { perfect?: boolean; done?: number; total?: number }
  const note = notes.find((n) => n.date === date)

  const [answers, setAnswers] = useState<Answers>(() => ({
    wentWell: note?.wentWell ?? '',
    improve: note?.improve ?? '',
    grateful: [note?.grateful?.[0] ?? '', note?.grateful?.[1] ?? '', note?.grateful?.[2] ?? ''],
  }))
  const [celebrate, setCelebrate] = useState<null | { perfect: boolean }>(null)
  const timer = useRef<number | undefined>(undefined)
  const gratefulRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

  const persist = (a: Answers) =>
    saveNote(date, {
      wentWell: a.wentWell.trim() || undefined,
      improve: a.improve.trim() || undefined,
      grateful: a.grateful.some((g) => g.trim()) ? a.grateful.map((g) => g.trim()) : undefined,
    })

  // Autosave as you type, so nothing is lost if you leave mid-way.
  const update = (patch: Partial<Answers>) => {
    const next = { ...answers, ...patch }
    setAnswers(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void persist(next), 400)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today && diffDays(today, date) <= 14
  if (!valid) return <Navigate to="/checkin" replace />

  const day = dailyScore(scoring, date)
  const done = state.done ?? day.done
  const total = state.total ?? day.total
  const perfect = state.perfect ?? (total > 0 && done === total)
  const daysBack = diffDays(today, date)
  const label = daysBack === 0 ? 'Tonight' : daysBack === 1 ? 'Last night' : format(fromKey(date), 'EEEE d MMM')

  const finish = async () => {
    window.clearTimeout(timer.current)
    await persist(answers)
    haptic(perfect ? [12, 60, 12, 60, 30] : [15, 50, 15])
    setCelebrate({ perfect })
    setTimeout(() => navigate('/'), perfect ? 1900 : 1300)
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="flex items-center justify-between pb-2 pt-1">
        <button onClick={() => navigate('/checkin')} className="-ml-1 flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-accent">
          <ChevronLeft size={18} /> Check-in
        </button>
        <button onClick={finish} className="min-h-11 px-2 text-sm font-medium text-muted">
          Skip
        </button>
      </div>

      <motion.header {...stagger(0)} className="pb-5">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">{label} · Reflect</p>
        <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-tight">How did today go?</h1>
        {total > 0 && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <span className="tabular rounded-full px-2.5 py-0.5 text-[13px] font-semibold text-[#10121f]" style={{ background: scoreColor(done / total) }}>
              {done}/{total}
            </span>
            habits done {daysBack === 0 ? 'tonight' : 'that day'}
          </p>
        )}
      </motion.header>

      <div className="flex flex-col gap-4">
        <Prompt i={1} icon={<Sun size={18} />} title="What went well?" hue="oklch(0.8 0.15 80)">
          <textarea
            rows={3}
            value={answers.wentWell}
            onChange={(e) => update({ wentWell: e.target.value })}
            placeholder="A small win, a habit that felt easy, a good moment…"
            className="field resize-none"
            maxLength={500}
          />
        </Prompt>

        <Prompt i={2} icon={<TrendingUp size={18} />} title="What can I improve tomorrow?" hue="oklch(0.75 0.13 230)">
          <textarea
            rows={3}
            value={answers.improve}
            onChange={(e) => update({ improve: e.target.value })}
            placeholder="One thing to do differently, and how you'll make it easier…"
            className="field resize-none"
            maxLength={500}
          />
        </Prompt>

        <Prompt i={3} icon={<Heart size={18} />} title="Three things I'm grateful for" hue="oklch(0.74 0.15 0)">
          <div className="flex flex-col gap-2">
            {answers.grateful.map((g, idx) => (
              <label key={idx} className="flex items-center gap-3">
                <span className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--cell)] text-[13px] font-semibold text-muted">{idx + 1}</span>
                <input
                  ref={gratefulRefs[idx]}
                  value={g}
                  onChange={(e) => {
                    const grateful = [...answers.grateful] as Answers['grateful']
                    grateful[idx] = e.target.value
                    update({ grateful })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (idx < 2) gratefulRefs[idx + 1].current?.focus()
                      else (e.target as HTMLInputElement).blur()
                    }
                  }}
                  enterKeyHint={idx < 2 ? 'next' : 'done'}
                  placeholder={['Someone…', 'Something…', 'Anything, however small…'][idx]}
                  className="field"
                  maxLength={140}
                />
              </label>
            ))}
          </div>
        </Prompt>
      </div>

      <motion.div {...stagger(4)}>
        <Button className="mt-6 w-full !min-h-14 text-[17px]" onClick={finish}>
          Finish
        </Button>
        <p className="mt-3 text-center text-xs text-faint">Saved as you type. You can look back on it in Insights.</p>
      </motion.div>

      <Celebration state={celebrate} />
    </div>
  )
}

function Prompt({ i, icon, title, hue, children }: { i: number; icon: ReactNode; title: string; hue: string; children: ReactNode }) {
  return (
    <motion.section {...stagger(i)} className="glass rounded-[24px] p-4">
      <h2 className="mb-3 flex items-center gap-2.5 text-[16px] font-semibold">
        <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ color: hue, background: `color-mix(in oklab, ${hue} 18%, transparent)` }}>
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </motion.section>
  )
}
