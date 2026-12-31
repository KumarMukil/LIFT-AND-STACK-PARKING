import { Car, Orbit } from 'lucide-react'
import { PageHeader } from '../components/layout/PageHeader'
import { GiantWheelTower } from '../components/parking/GiantWheelTower'
import {
  LiveOperation,
  OperationsPanel,
  ParkingStats,
  SlotInfoPanel,
  VehicleList,
} from '../components/parking/ParkingPanels'
import { RoundRobinPanel } from '../components/parking/RoundRobinPanel'
import { SafetyPanel } from '../components/parking/SafetyPanel'
import { useSystemState } from '../components/parking/parkingHelpers'
import { Card, SectionTitle, StatusPill } from '../components/ui/primitives'
import { useParking } from '../store/parkingStore'

export default function ParkingPage() {
  const sys = useSystemState()
  const activeCabin = useParking((s) => s.slots.find((x) => x.index === s.wheel.activeIndex)?.id ?? 'C-01')

  return (
    <>
      <PageHeader
        icon={<Car className="size-7" />}
        title="Vertical Rotary Stack Parking"
        subtitle="12-pallet steel-truss carousel · Round Robin scheduling"
      >
        <StatusPill tone={sys.tone} pulse={sys.pulse}>{sys.label}</StatusPill>
      </PageHeader>

      <div className="mb-4">
        <ParkingStats />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <Card aria-labelledby="tower-title">
            <SectionTitle
              id="tower-title"
              icon={<Orbit className="size-5" />}
              title="Live rotary tower"
              subtitle="Click any pallet or step CW / CCW"
              action={<StatusPill tone="blue">At gate · {activeCabin}</StatusPill>}
            />
            <GiantWheelTower />
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-mist">
              <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-dashed border-mint-400" /> Vacant</li>
              <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-volt-500 bg-volt-500/30" /> Occupied</li>
              <li className="flex items-center gap-1.5"><span className="hatch size-3 rounded border border-amber-400" /> Reserved</li>
              <li className="flex items-center gap-1.5"><span className="hatch-coral size-3 rounded border border-coral-400" /> Maintenance</li>
              <li className="flex items-center gap-1.5"><span className="rounded bg-mint-400 px-1 text-[0.55rem] font-extrabold text-ink-950">RR</span> Next Round Robin</li>
            </ul>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <OperationsPanel />
          <RoundRobinPanel />
          <LiveOperation />
          <SlotInfoPanel />
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2 xl:items-start">
        <VehicleList />
        <SafetyPanel />
      </div>
    </>
  )
}
