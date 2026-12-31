import { MotionConfig } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { SheetHost } from './components/sheets/SheetHost'
import { ConfirmHost } from './components/ui/Sheet'
import { Toaster } from './components/ui/Toaster'
import { useSimulation } from './hooks/useSimulation'
import HomePage from './pages/HomePage'
import { applySettingsToDocument, useSettings } from './store/settingsStore'

const LiftPage = lazy(() => import('./pages/LiftPage'))
const ParkingPage = lazy(() => import('./pages/ParkingPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function PageFallback() {
  return (
    <div className="glass grid min-h-[40vh] place-items-center rounded-[28px]" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-mist">
        <Loader2 className="size-8 animate-spin text-volt-400" />
        <span className="text-sm font-medium">Loading module…</span>
      </div>
    </div>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function AppInner() {
  const settings = useSettings()
  useSimulation()

  useEffect(() => {
    applySettingsToDocument(settings)
  }, [settings])

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <ScrollToTop />
      <AppShell>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/lift" element={<LiftPage />} />
            <Route path="/parking" element={<ParkingPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
      <SheetHost />
      <ConfirmHost />
      <Toaster />
    </MotionConfig>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  )
}
