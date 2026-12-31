import {
  Accessibility,
  Eye,
  Gauge,
  Radio,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  Type,
  User,
  Volume2,
} from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../components/layout/PageHeader'
import { Button } from '../components/ui/Button'
import { WheelchairIcon } from '../components/ui/icons'
import { Card, Segmented, SectionTitle, StatusPill } from '../components/ui/primitives'
import { Toggle } from '../components/ui/Toggle'
import { recognitionSupported, speak, speechSynthesisSupported } from '../lib/speech'
import { useLift } from '../store/liftStore'
import { notify } from '../store/notificationStore'
import { useSettings } from '../store/settingsStore'
import { confirmAction } from '../store/uiStore'

export default function SettingsPage() {
  const settings = useSettings()
  const wheelchair = useLift((s) => s.wheelchair)
  const setWheelchair = useLift((s) => s.setWheelchair)
  const traffic = useLift((s) => s.traffic)
  const setTraffic = useLift((s) => s.setTraffic)
  const [nameDraft, setNameDraft] = useState(settings.userName)

  const saveName = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = nameDraft.trim()
    if (!clean) return
    settings.setUserName(clean)
    notify({ system: 'system', level: 'success', title: 'Profile updated', body: `Greeting updated to ${clean}.` })
  }

  const testVoice = () => {
    speak('Welcome to Vertix. Smart lift and stack parking systems are online and ready.')
    notify({ system: 'system', level: 'info', title: 'Playing test announcement' })
  }

  const resetAll = async () => {
    const ok = await confirmAction({
      title: 'Reset all demo data?',
      body: 'Accessibility settings will revert to defaults and the simulation state will reload cleanly.',
      tone: 'warning',
      confirmLabel: 'Reset & reload',
    })
    if (!ok) return
    settings.reset()
    try {
      window.localStorage.removeItem('vertix-settings')
    } catch {
      /* ignore */
    }
    window.location.reload()
  }

  return (
    <>
      <PageHeader
        icon={<Settings className="size-7" />}
        title="Settings"
        subtitle="Accessibility, voice assistance, simulation speed & preferences"
      >
        <StatusPill tone={settings.highContrast ? 'blue' : 'green'} pulse={false}>
          {settings.highContrast ? 'High contrast' : 'Standard theme'}
        </StatusPill>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* Accessibility */}
        <Card aria-labelledby="pref-a11y">
          <SectionTitle
            id="pref-a11y"
            icon={<Accessibility className="size-5" />}
            title="Accessibility"
            subtitle="Designed for elderly users and people with disabilities"
          />
          <div className="space-y-2.5">
            <Toggle
              checked={settings.largeMode}
              onChange={() => settings.toggle('largeMode')}
              icon={<Type className="size-5" />}
              label="Large buttons & text"
              description="Increases typography scale and touch targets across the app"
            />
            <Toggle
              checked={settings.highContrast}
              onChange={() => settings.toggle('highContrast')}
              icon={<Eye className="size-5" />}
              label="High-contrast mode"
              description="Pure black surfaces with crisp white borders for AAA legibility"
            />
            <Toggle
              checked={settings.reducedMotion}
              onChange={() => settings.toggle('reducedMotion')}
              icon={<Sparkles className="size-5" />}
              label="Reduced motion"
              description="Minimizes animations and transitions for motion sensitivity"
            />
            <Toggle
              checked={wheelchair}
              onChange={setWheelchair}
              icon={<WheelchairIcon className="size-5" />}
              label="Wheelchair priority assist"
              description="Keeps lift doors open longer (6.5 s) and displays priority badge"
            />
            <Toggle
              checked={settings.haptics}
              onChange={() => settings.toggle('haptics')}
              icon={<Smartphone className="size-5" />}
              label="Tactile vibration feedback"
              description="Gentle haptic buzz on mobile button presses"
            />
          </div>
        </Card>

        <div className="grid content-start gap-4">
          {/* Voice & Audio */}
          <Card aria-labelledby="pref-voice">
            <SectionTitle
              id="pref-voice"
              icon={<Volume2 className="size-5" />}
              title="Voice & audio feedback"
              subtitle="Spoken announcements and floor selection"
            />
            <div className="space-y-3">
              <Toggle
                checked={settings.voice}
                onChange={() => settings.toggle('voice')}
                icon={<Volume2 className="size-5" />}
                label="Automatic announcements"
                description="Announces floor arrivals, door open/close and emergency alerts"
              />
              <Button
                variant="secondary"
                size="lg"
                block
                disabled={!speechSynthesisSupported()}
                onClick={testVoice}
                icon={<Volume2 className="size-5" />}
              >
                Test audio announcement
              </Button>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-2xl bg-ink-900/60 p-3">
                  <dt className="text-slate uppercase">Speech output</dt>
                  <dd className="mt-0.5 font-semibold text-mint-400">
                    {speechSynthesisSupported() ? 'Supported' : 'Unavailable'}
                  </dd>
                </div>
                <div className="rounded-2xl bg-ink-900/60 p-3">
                  <dt className="text-slate uppercase">Voice commands</dt>
                  <dd className="mt-0.5 font-semibold text-fog">
                    {recognitionSupported() ? 'Supported (Chrome/Edge)' : 'Not supported here'}
                  </dd>
                </div>
              </dl>
            </div>
          </Card>

          {/* Simulation */}
          <Card aria-labelledby="pref-sim">
            <SectionTitle
              id="pref-sim"
              icon={<Gauge className="size-5" />}
              title="Simulation controls"
              subtitle="Adjust demo speed and ambient building traffic"
            />
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-ink-900/50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Simulation speed</p>
                  <p className="text-xs text-mist">Speeds up lift travel &amp; parking cycles</p>
                </div>
                <Segmented
                  label="Settings simulation speed"
                  value={settings.speed}
                  onChange={settings.setSpeed}
                  options={[
                    { value: 1, label: '1×' },
                    { value: 2, label: '2×' },
                    { value: 4, label: '4×' },
                  ]}
                />
              </div>
              <Toggle
                checked={traffic}
                onChange={setTraffic}
                icon={<Radio className="size-5" />}
                label="Live building traffic"
                description="Generates periodic hall calls from other floors for realism"
              />
            </div>
          </Card>

          {/* Profile & Reset */}
          <Card aria-labelledby="pref-profile">
            <SectionTitle
              id="pref-profile"
              icon={<User className="size-5" />}
              title="Resident profile & data"
            />
            <form onSubmit={saveName} className="mb-4 flex gap-2">
              <input
                aria-label="Your display name"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Enter your name"
                maxLength={24}
                className="min-h-12 flex-1 rounded-2xl border border-[var(--line-strong)] bg-ink-900 px-4 text-sm font-semibold text-fog focus:border-volt-400 focus:outline-none"
              />
              <Button type="submit" size="md" variant="secondary">
                Save
              </Button>
            </form>
            <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
              <div>
                <p className="text-sm font-semibold">Reset demo state</p>
                <p className="text-xs text-mist">Restores defaults and fresh seeded bays</p>
              </div>
              <Button size="sm" variant="danger" onClick={resetAll} icon={<RotateCcw className="size-4" />}>
                Reset
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
