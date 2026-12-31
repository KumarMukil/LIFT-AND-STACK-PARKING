import { ArrowUpDown, Building2 } from 'lucide-react'
import { MAX_FLOOR, MIN_FLOOR } from '../engine/liftEngine'
import { LiftShaft } from '../components/lift/LiftShaft'
import {
  DoorControls,
  EmergencyPanel,
  FloorKeypad,
  HallCallPanel,
  LiftAccessibility,
  LiftLog,
} from '../components/lift/LiftControls'
import { LiftDisplay, LiftStatusGrid } from '../components/lift/LiftStatus'
import { PageHeader } from '../components/layout/PageHeader'
import { Card, SectionTitle, StatusPill } from '../components/ui/primitives'
import { useLift } from '../store/liftStore'

export default function LiftPage() {
  const emergency = useLift((s) => s.emergency)
  const phase = useLift((s) => s.phase)

  return (
    <>
      <PageHeader icon={<ArrowUpDown className="size-7" />} title="Smart Lift" subtitle="Tower A · Lift 1 · 11 stops, B1 to floor 9">
        <StatusPill tone={emergency ? 'red' : phase === 'idle' ? 'green' : 'blue'} pulse>
          {emergency ? 'Emergency' : phase === 'idle' ? 'Online' : 'In motion'}
        </StatusPill>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <Card aria-labelledby="shaft-title">
            <SectionTitle
              id="shaft-title"
              icon={<Building2 className="size-5" />}
              title="Live shaft view"
              subtitle={`B1 → ${MAX_FLOOR} · real-time position`}
            />
            <LiftShaft />
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-mist">
              <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-mint-400" /> You are here</li>
              <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-volt-400" /> Selected stop</li>
              <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber-400" /> Call pending</li>
            </ul>
            <p className="sr-only">Floors range from {MIN_FLOOR} to {MAX_FLOOR}.</p>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <LiftDisplay />
          <LiftStatusGrid />
          <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
            <FloorKeypad />
            <div className="grid content-start gap-4">
              <HallCallPanel />
              <DoorControls />
            </div>
          </div>
          <EmergencyPanel />
          <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
            <LiftAccessibility />
            <LiftLog />
          </div>
        </div>
      </div>
    </>
  )
}
