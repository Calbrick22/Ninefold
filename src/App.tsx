import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppDataProvider, useAppData } from './hooks/useAppData'
import { useApplyTheme } from './hooks/useTheme'
import { useReminder } from './hooks/useReminder'
import { useWidgets } from './hooks/useWidgets'
import { Background } from './components/Background'
import { TabBar } from './components/TabBar'
import { FeedbackProvider } from './components/Feedback'
import { UpdateToast } from './components/UpdateToast'
import { ChartScreen } from './screens/Chart'
import { CheckInScreen } from './screens/CheckIn'
import { InsightsScreen } from './screens/Insights'
import { SettingsScreen } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'
import { ReflectScreen } from './screens/Reflect'
import { FirstSyncNotice, SyncAgent } from './components/Sync'
import { syncEnabled } from './db/db'

function Shell() {
  const data = useAppData()
  const location = useLocation()
  useApplyTheme(data.settings.theme)
  useReminder(data)
  useWidgets(data)

  // Existing users (e.g. after an import) never see onboarding.
  // A device that joined by sign-in already has a chart, so skip the introduction there too.
  const showOnboarding = !data.settings.onboarded && !(syncEnabled && data.goal)

  return (
    <>
      <Background />
      <UpdateToast />
      <SyncAgent />
      {showOnboarding ? (
        <Onboarding />
      ) : (
        <>
          {/* Frosted strip under the status bar so content scrolls beneath it cleanly. */}
          <div
            aria-hidden="true"
            className="fixed inset-x-0 top-0 z-40"
            style={{
              height: 'env(safe-area-inset-top)',
              background: 'var(--glass-strong)',
              WebkitBackdropFilter: 'blur(20px)',
              backdropFilter: 'blur(20px)',
            }}
          />
          <main
            className="min-h-dvh px-4"
            style={{
              paddingTop: 'max(env(safe-area-inset-top), 12px)',
              paddingBottom: 'calc(max(env(safe-area-inset-bottom), 12px) + 96px)',
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.25, 0.8, 0.3, 1] }}
              >
                <Routes location={location}>
                  <Route path="/" element={<ChartScreen />} />
                  <Route path="/checkin" element={<CheckInScreen />} />
                  <Route path="/reflect/:date" element={<ReflectScreen />} />
                  <Route path="/insights" element={<InsightsScreen />} />
                  <Route path="/settings" element={<SettingsScreen />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </main>
          <TabBar />
        </>
      )}
    </>
  )
}

function Splash() {
  return (
    <>
      <Background />
      <UpdateToast />
      <div className="grid min-h-dvh place-items-center px-6">
        <div>
          <div className="mx-auto grid w-16 grid-cols-3 gap-1 opacity-60">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className={`aspect-square rounded ${i === 4 ? 'bg-accent' : 'tile'}`} />
            ))}
          </div>
          <FirstSyncNotice />
        </div>
      </div>
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppDataProvider fallback={<Splash />}>
        <FeedbackProvider>
          <HashRouter>
            <Shell />
          </HashRouter>
        </FeedbackProvider>
      </AppDataProvider>
    </MotionConfig>
  )
}
