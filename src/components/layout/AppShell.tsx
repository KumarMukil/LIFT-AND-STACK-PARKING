import { motion } from 'framer-motion'
import {
  ArrowUpDown,
  Bell,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  Eye,
  Home,
  Plus,
  Settings,
  Volume2,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useNow } from '../../hooks/useSimulation'
import { clock, cn, floorLabel } from '../../lib/utils'
import { useLift } from '../../store/liftStore'
import { useNotifications } from '../../store/notificationStore'
import { useParking } from '../../store/parkingStore'
import { useSettings } from '../../store/settingsStore'
import { useUi } from '../../store/uiStore'
import { BrandMark } from '../ui/icons'
import { LiveDot } from '../ui/primitives'

const NAV = [
  { to: '/', label: 'Overview', short: 'Home', icon: Home },
  { to: '/lift', label: 'Smart Lift', short: 'Lift', icon: ArrowUpDown },
  { to: '/parking', label: 'Stack Parking', short: 'Parking', icon: Car },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings },
]

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const now = useNow(1000)

  const open = useUi((s) => s.open)
  const unread = useNotifications((s) => s.notices.filter((n) => !n.read).length)
  const highContrast = useSettings((s) => s.highContrast)
  const voice = useSettings((s) => s.voice)
  const toggle = useSettings((s) => s.toggle)

  const liftFloor = useLift((s) => s.floor)
  const liftEmergency = useLift((s) => s.emergency)
  const freeSlots = useParking((s) => s.slots.filter((x) => x.status === 'vacant' && !x.pendingOp).length)
  const parkEStop = useParking((s) => s.safety.eStop)
  const obstacle = useParking((s) => s.safety.obstacle)

  const alertActive = !!liftEmergency || parkEStop
  const healthLabel = alertActive ? 'Alert active' : obstacle ? 'Attention' : 'All online'
  const healthTone = alertActive ? 'red' : obstacle ? 'amber' : 'green'

  return (
    <div className="min-h-dvh">
      <div className="aurora" aria-hidden="true" />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-xl focus:bg-volt-500 focus:px-4 focus:py-2 focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* ───────── Desktop Sidebar ───────── */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'glass-solid fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[var(--line)] transition-[width] duration-300 lg:flex',
          collapsed ? 'w-[5.25rem]' : 'w-[17rem]',
        )}
      >
        {/* Brand */}
        <div className="flex h-20 items-center justify-between gap-2 px-4">
          <NavLink to="/" className="flex min-w-0 items-center gap-3 rounded-2xl p-1 outline-none">
            <BrandMark className="size-10 shrink-0 shadow-glow" />
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-display text-lg leading-none font-bold tracking-tight">Vertix</p>
                <p className="mt-1 truncate text-[0.68rem] font-medium tracking-wider text-slate uppercase">
                  Infrastructure OS
                </p>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="grid size-8 shrink-0 place-items-center rounded-xl text-mist transition-colors hover:bg-white/10 hover:text-fog"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1.5 px-3 py-2">
          {NAV.map((item) => {
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            const badge =
              item.to === '/lift'
                ? floorLabel(liftFloor)
                : item.to === '/parking'
                  ? String(freeSlots)
                  : null
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'group relative flex min-h-12 items-center gap-3 rounded-2xl px-3.5 font-medium transition-colors',
                  active ? 'text-white' : 'text-mist hover:bg-white/6 hover:text-fog',
                  collapsed && 'justify-center px-0',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-2xl border border-volt-400/40 bg-gradient-to-r from-volt-500/25 to-volt-600/10 shadow-glow"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <item.icon className={cn('relative size-5 shrink-0', active && 'text-volt-300')} />
                {!collapsed && <span className="relative flex-1 text-[0.95rem]">{item.label}</span>}
                {!collapsed && badge && (
                  <span
                    className={cn(
                      'relative rounded-lg px-2 py-0.5 font-display text-xs font-bold tabular',
                      item.to === '/lift' && liftEmergency
                        ? 'bg-coral-500/25 text-coral-400'
                        : item.to === '/parking' && parkEStop
                          ? 'bg-coral-500/25 text-coral-400'
                          : 'bg-ink-700 text-mint-400',
                    )}
                  >
                    {badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Quick action button */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => open('quick')}
            className={cn(
              'flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-volt-500 to-volt-600 font-semibold text-white shadow-glow transition-transform hover:brightness-110 active:scale-[0.98]',
              collapsed && 'px-0',
            )}
            aria-label="Open quick actions"
          >
            <Plus className="size-5" />
            {!collapsed && <span>Quick action</span>}
          </button>
        </div>

        {/* Accessibility quick bar */}
        <div className="border-t border-[var(--line)] p-3">
          <div className={cn('flex gap-2', collapsed ? 'flex-col' : 'flex-row')}>
            <button
              type="button"
              onClick={() => toggle('highContrast')}
              aria-pressed={highContrast}
              title="Toggle high contrast"
              className={cn(
                'flex flex-1 min-h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors',
                highContrast
                  ? 'border-volt-400 bg-volt-500/20 text-volt-300'
                  : 'border-[var(--line)] bg-ink-900/60 text-mist hover:text-fog',
              )}
            >
              <Eye className="size-4" />
              {!collapsed && 'Contrast'}
            </button>
            <button
              type="button"
              onClick={() => toggle('voice')}
              aria-pressed={voice}
              title="Toggle voice announcements"
              className={cn(
                'flex flex-1 min-h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors',
                voice
                  ? 'border-mint-400 bg-mint-400/15 text-mint-400'
                  : 'border-[var(--line)] bg-ink-900/60 text-mist hover:text-fog',
              )}
            >
              <Volume2 className="size-4" />
              {!collapsed && 'Voice'}
            </button>
          </div>
        </div>
      </aside>

      {/* ───────── Main Column ───────── */}
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-300',
          collapsed ? 'lg:pl-[5.25rem]' : 'lg:pl-[17rem]',
        )}
      >
        {/* Top bar */}
        <header className="glass sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-x-0 border-t-0 px-4 sm:h-[4.5rem] sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <NavLink to="/" className="shrink-0 lg:hidden" aria-label="Vertix Home">
              <BrandMark className="size-9" />
            </NavLink>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Building2 className="hidden size-4 text-volt-400 sm:block" aria-hidden="true" />
                <p className="truncate font-display text-sm font-semibold sm:text-base">
                  Skyline Residences
                </p>
                <span className="hidden rounded-md bg-white/8 px-1.5 py-0.5 text-[0.65rem] font-semibold text-mist sm:inline">
                  Tower A
                </span>
              </div>
              <p className="truncate text-[0.7rem] text-slate lg:hidden">
                Smart Lift &amp; Stack Parking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* System health pill */}
            <div
              className={cn(
                'hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold sm:flex',
                healthTone === 'red'
                  ? 'border-coral-400/50 bg-coral-500/15 text-coral-400'
                  : healthTone === 'amber'
                    ? 'border-amber-400/50 bg-amber-400/12 text-amber-400'
                    : 'border-mint-400/35 bg-mint-400/10 text-mint-400',
              )}
              role="status"
            >
              <LiveDot tone={healthTone} pulse />
              {healthLabel}
            </div>

            {/* Live clock */}
            <span className="hidden rounded-xl border border-[var(--line)] bg-ink-900/60 px-3 py-1.5 font-display text-sm font-semibold text-fog tabular md:inline">
              {clock(now)}
            </span>

            {/* Accessibility quick toggle (mobile/tablet) */}
            <button
              type="button"
              onClick={() => toggle('highContrast')}
              aria-pressed={highContrast}
              aria-label={highContrast ? 'Turn off high contrast' : 'Turn on high contrast'}
              className={cn(
                'grid size-10 place-items-center rounded-2xl border transition-colors lg:hidden',
                highContrast
                  ? 'border-volt-400 bg-volt-500/20 text-volt-300'
                  : 'border-[var(--line)] bg-ink-900/60 text-mist hover:text-fog',
              )}
            >
              <Eye className="size-5" />
            </button>

            {/* Notifications bell */}
            <button
              type="button"
              onClick={() => open('notifications')}
              aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              className="relative grid size-10 place-items-center rounded-2xl border border-[var(--line)] bg-ink-900/60 text-fog transition-colors hover:border-volt-400/50 hover:bg-ink-800 sm:size-11"
            >
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-coral-500 px-1 text-[0.65rem] leading-5 font-bold text-white shadow-glow-coral tabular">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main content */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-[90rem] flex-1 px-4 pt-5 pb-32 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12"
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* ───────── Mobile Bottom Navigation ───────── */}
      <nav
        aria-label="Mobile navigation"
        className="glass-solid safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line-strong)] lg:hidden"
      >
        <div className="mx-auto grid h-[4.25rem] max-w-lg grid-cols-5 items-center px-2">
          {NAV.slice(0, 2).map((item) => {
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'relative flex h-full flex-col items-center justify-center gap-0.5 text-[0.68rem] font-semibold transition-colors',
                  active ? 'text-volt-300' : 'text-slate',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab"
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-volt-400 shadow-glow"
                  />
                )}
                <item.icon className="size-5" />
                <span>{item.short}</span>
              </NavLink>
            )
          })}

          {/* Raised center Quick Action FAB */}
          <div className="flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => open('quick')}
              aria-label="Quick actions"
              className="grid size-14 -translate-y-4 place-items-center rounded-full border-4 border-ink-950 bg-gradient-to-br from-volt-400 via-volt-500 to-volt-600 text-white shadow-glow"
            >
              <Plus className="size-7" strokeWidth={2.5} />
            </motion.button>
          </div>

          {NAV.slice(2).map((item) => {
            const active = location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'relative flex h-full flex-col items-center justify-center gap-0.5 text-[0.68rem] font-semibold transition-colors',
                  active ? 'text-volt-300' : 'text-slate',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab"
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-volt-400 shadow-glow"
                  />
                )}
                <item.icon className="size-5" />
                <span>{item.short}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
