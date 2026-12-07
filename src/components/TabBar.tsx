import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChartIcon, CheckCircleIcon, GearIcon, GridIcon } from './Icons'

const TABS = [
  { to: '/', label: 'Chart', Icon: GridIcon },
  { to: '/checkin', label: 'Check in', Icon: CheckCircleIcon },
  { to: '/insights', label: 'Insights', Icon: ChartIcon },
  { to: '/settings', label: 'Settings', Icon: GearIcon },
]

export function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-4"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}
    >
      <div className="glass-strong flex w-full max-w-md items-stretch rounded-[26px] p-1.5">
        {TABS.map(({ to, label, Icon }) => {
          const active = to === '/' ? pathname === '/' : pathname.startsWith(to) || (to === '/checkin' && pathname.startsWith('/reflect'))
          return (
            <NavLink
              key={to}
              to={to}
              className={`relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-medium transition-colors ${
                active ? 'text-accent' : 'text-muted'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tab-indicator"
                  className="absolute inset-0 rounded-[20px] bg-accent-soft"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <Icon size={22} className="relative" />
              <span className="relative">{label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
