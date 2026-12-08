import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { saveGoal, saveTarget, updateSettings } from '../db/actions'
import { useAppData } from '../hooks/useAppData'
import { Button } from '../components/ui'
import { CloseIcon, PlusIcon, SparkIcon } from '../components/Icons'
import { suggestTargets } from '../lib/suggestions'
import { NfIcon } from '../lib/icons'
import { MAX_TARGETS } from '../db/types'
import { isIOS, isStandalone } from '../lib/platform'
import { startAccount, useSync } from '../components/Sync'
import { useBackHandler } from '../lib/back'
import { CloudIcon } from '../components/Icons'

const slide = {
  initial: (dir: number) => ({ opacity: 0, x: dir * 40 }),
  animate: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -40 }),
}

export function Onboarding() {
  const { goal, targets } = useAppData()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [why, setWhy] = useState(goal?.description ?? '')
  const [names, setNames] = useState<string[]>(targets.map((t) => t.title))
  const [draft, setDraft] = useState('')
  const sync = useSync()
  // Last step offers an account, unless this device is already signed in.
  const steps = sync.signedIn ? 3 : 4

  const go = (n: number) => {
    setDir(n > step ? 1 : -1)
    setStep(n)
  }
  // Android back steps back through set-up.
  useBackHandler(() => (step > 0 ? (go(step - 1), true) : false))

  const save = async () => {
    if (title.trim()) await saveGoal({ title: title.trim(), description: why.trim() || undefined, targetDate: goal?.targetDate })
    if (targets.length === 0) {
      const all = [...names, draft].map((n) => n.trim()).filter(Boolean).slice(0, MAX_TARGETS)
      for (let i = 0; i < all.length; i++) await saveTarget({ title: all[i], position: i })
    }
    await updateSettings({ onboarded: true })
  }

  const finish = async () => {
    await save()
    navigate('/')
  }

  const finishWithAccount = async () => {
    await save()
    location.hash = '#/'
    startAccount('create')
  }

  const skip = async () => {
    await updateSettings({ onboarded: true })
    navigate('/')
  }

  const addName = () => {
    if (!draft.trim() || names.length >= MAX_TARGETS) return
    setNames([...names, draft.trim()])
    setDraft('')
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6" style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)', paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
      <div className="flex items-center justify-between py-2">
        <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${steps}`}>
          {Array.from({ length: steps }, (_, i) => (
            <motion.span key={i} className="h-1.5 rounded-full bg-accent" animate={{ width: i === step ? 24 : 8, opacity: i <= step ? 1 : 0.3 }} />
          ))}
        </div>
        {step < 3 && (
          <button onClick={skip} className="min-h-11 px-2 text-sm font-medium text-muted">
            Skip, I'll do it later
          </button>
        )}
      </div>

      <div className="relative flex flex-1 flex-col justify-center">
        <AnimatePresence mode="wait" custom={dir}>
          {step === 0 && (
            <motion.div key="intro" custom={dir} variants={slide} initial="initial" animate="animate" exit="exit" transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <GridMotif />
              <h1 className="mt-10 text-[34px] font-bold leading-tight tracking-tight">One goal.<br />Eight targets.<br />Sixty-four habits.</h1>
              <p className="mt-4 text-[16px] leading-relaxed text-muted">
                The Mandala Chart comes from the Harada Method. You write one big goal in the centre of a 3×3 grid and surround it
                with the eight things that would make it happen. Each of those becomes the centre of its own grid, ringed by the
                small daily actions that build it. Ninefold turns the chart into a nightly ritual: tick off what you did, and watch
                weak areas turn green.
              </p>
            </motion.div>
          )}
          {step === 1 && (
            <motion.div key="goal" custom={dir} variants={slide} initial="initial" animate="animate" exit="exit" transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <p className="text-[15px] font-semibold text-accent">The centre</p>
              <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">What's your big goal?</h1>
              <p className="mt-2 text-muted">Make it ambitious and specific. You can change it any time.</p>
              <input className="field mt-6 !text-lg" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Run a sub-3:30 marathon" autoFocus />
              <textarea className="field mt-3 min-h-24 resize-none" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Why does this matter to you? (optional)" />
            </motion.div>
          )}
          {step === 2 && (
            <motion.div key="targets" custom={dir} variants={slide} initial="initial" animate="animate" exit="exit" transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <p className="text-[15px] font-semibold text-accent">The ring</p>
              <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">What would make it happen?</h1>
              <p className="mt-2 text-muted">Add up to eight supporting targets, like Fitness, Sleep, Nutrition or Mindset. You'll add habits to each on the chart.</p>
              {targets.length > 0 ? (
                <p className="mt-6 text-sm text-muted">You already have {targets.length} targets on your chart.</p>
              ) : (
                <>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <AnimatePresence>
                      {names.map((n, i) => (
                        <motion.span
                          key={n + i}
                          layout
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className="glass flex items-center gap-1 rounded-full py-1.5 pl-3.5 pr-1.5 text-sm font-medium"
                        >
                          {n}
                          <button aria-label={`Remove ${n}`} className="grid h-7 w-7 place-items-center rounded-full text-muted" onClick={() => setNames(names.filter((_, j) => j !== i))}>
                            <CloseIcon size={14} />
                          </button>
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                  {names.length < MAX_TARGETS && (
                    <div className="mt-5">
                      <span className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-muted">
                        <SparkIcon size={13} className="text-accent" /> {title.trim() ? 'Suggested for your goal' : 'Popular targets'}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {suggestTargets(title, names, 8).map((x) => (
                          <motion.button
                            key={x.name}
                            layout
                            whileTap={{ scale: 0.94 }}
                            onClick={() => names.length < MAX_TARGETS && setNames([...names, x.name])}
                            className="tile flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium"
                          >
                            <NfIcon name={x.icon} size={14} className="text-accent" />
                            {x.name}
                            <PlusIcon size={13} className="text-faint" />
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}
                  {names.length < MAX_TARGETS && (
                    <form
                      className="mt-4 flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        addName()
                      }}
                    >
                      <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Or type your own (${names.length + 1} of 8)`} maxLength={60} />
                      <button type="submit" aria-label="Add target" className="tile grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[14px] text-accent">
                        <PlusIcon />
                      </button>
                    </form>
                  )}
                </>
              )}
            </motion.div>
          )}
          {step === 3 && (
            <motion.div key="account" custom={dir} variants={slide} initial="initial" animate="animate" exit="exit" transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-[28px] bg-accent-soft text-accent">
                <CloudIcon size={38} />
              </div>
              <p className="mt-8 text-[15px] font-semibold text-accent">Keep it safe</p>
              <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">Save your chart to a free account</h1>
              <p className="mt-3 text-[16px] leading-relaxed text-muted">
                Your chart is backed up and stays in step on your phone, tablet and computer. There's no password: we email you a code
                when you sign in.
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-faint">Prefer to keep everything on this device? That works too, and you can create an account later in Settings.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex gap-3 pt-6">
        {step > 0 && (
          <Button variant="ghost" onClick={() => go(step - 1)}>
            Back
          </Button>
        )}
        {step < 2 ? (
          <Button className="flex-1" onClick={() => go(step + 1)}>
            {step === 0 ? 'Get started' : title.trim() ? 'Next' : 'Skip this step'}
          </Button>
        ) : step === 2 && steps === 4 ? (
          <Button className="flex-1" onClick={() => go(3)}>
            Next
          </Button>
        ) : step === 3 ? (
          <Button className="flex-1" onClick={finishWithAccount}>
            Create free account
          </Button>
        ) : (
          <Button className="flex-1" onClick={finish}>
            Open my chart
          </Button>
        )}
      </div>
      {step === 3 && (
        <button onClick={finish} className="mt-3 min-h-11 text-sm font-medium text-muted">
          Not now, open my chart
        </button>
      )}
      {step === 0 && isIOS() && !isStandalone() && (
        <p className="mt-4 rounded-2xl bg-accent-soft px-4 py-3 text-[13px] leading-relaxed text-accent">
          On iPhone, add Ninefold to your Home Screen first (Share → Add to Home Screen) and set it up from there. The Home Screen app
          keeps its own data, separate from Safari.
        </p>
      )}
      {step === 0 &&
        (sync.signedIn ? (
          <p className="mt-4 text-center text-[13px] text-muted">
            Signed in as {sync.user?.email ?? sync.user?.userId}.{' '}
            {sync.state?.phase === 'in-sync' ? 'No chart in this account yet, so let’s make one.' : 'Fetching your chart…'}
          </p>
        ) : (
          <button onClick={() => startAccount('signin', { joining: true })} className="mt-3 min-h-11 text-sm font-medium text-muted">
            Already have an account? <span className="font-semibold text-accent">Sign in</span>
          </button>
        ))}
    </div>
  )
}

function GridMotif() {
  return (
    <div className="mx-auto grid w-40 grid-cols-3 gap-2" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <motion.div
          key={i}
          className={`aspect-square rounded-xl ${i === 4 ? 'bg-gradient-to-br from-[#5eead4] to-[#8b5cf6] shadow-[0_0_28px_rgba(94,234,212,0.28)]' : 'glass'}`}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18, delay: i === 4 ? 0 : 0.15 + ((i * 3) % 8) * 0.05 }}
        />
      ))}
    </div>
  )
}
