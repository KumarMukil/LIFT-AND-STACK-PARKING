# Vertix — Smart Lift & Rotary Giant Wheel Parking Platform

**Vertix** is a mobile-first, accessible smart infrastructure dashboard simulating two integrated building systems for **Skyline Residences (Tower A)**:

1. **Smart Lift Operation System** — Real-time SCAN dispatch algorithm serving 11 stops (`B1`, `G`, `1–9`), animated shaft & sliding split doors, voice floor selection, spoken announcements, wheelchair assist mode, and 3-stage emergency intercom simulation.
2. **Rotary Giant Wheel Stack Parking (Round Robin)** — Interactive 12-cabin (`C-01`–`C-12`) vertical Ferris-wheel car carousel where every suspended gondola counter-rotates smoothly to keep vehicles upright & level at all times. Uses **Round Robin (`mod 12`) circular allocation** to balance wear evenly across cabins and **shortest-path CW/CCW rotation** to bring any cabin to the ground boarding bay.

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4** (custom deep navy, electric blue & mint design tokens, blueprint grid, high-contrast AAA theme)
- **Framer Motion** (spring-physics & counter-rotating Giant Wheel animations with reduced-motion support)
- **Zustand** (modular state stores with `localStorage` persistence for accessibility preferences)
- **React Router** (lazy-loaded route chunks)
- **Lucide React** (clean iconography)
- **Web Speech API** (TTS announcements & STT voice floor selection)

## Key Features

### Central Dashboard (`/`)
- Time-of-day welcome hero with live **System Health** gauge.
- Interactive **Building Cutaway Digital Twin** syncing lift car position and the **mini rotating Giant Wheel** in real time.
- Live KPI overview tiles, quick-access control strip, compact lift shaft preview, 12-cabin Round Robin ring matrix, recent activity feed, and notifications preview.

### Smart Lift Control (`/lift`)
- Live digital floor display with direction indicator, next stop, and dynamic ETA.
- 6-tile operational telemetry grid (Availability, Doors, Occupancy persons/kg, Emergency, Wait Time, Accessibility).
- Car-operating keypad with **Voice** button (works in Chrome/Edge; spoken announcements work across browsers).
- Hall call Up/Down controls, Open/Close door controls (instant reverse when closing while opening), Emergency Help flow with confirmation dialog & operator intercom simulation.
- Accessibility toggles (Large UI, High Contrast, Voice Announcements, Wheelchair Assist) and Demo Simulation controls (Live Traffic, `1×`/`2×`/`4×` speed).

### Rotary Stack Parking (`/parking`)
- **Animated Giant Wheel (`GiantWheelTower.tsx`)**: A-frame steel support legs, outer/inner circular truss rings, 12 radial spokes, central drive motor hub readout, and 12 upright counter-rotating gondolas (`C-01`–`C-12`) with SVG vehicles (`hatchback`, `sedan`, `suv`, `ev`, `van`).
- **Manual Step Rotation**: **`Step CCW`** / **`Step CW`** buttons (30° per cabin).
- **Round Robin Scheduler (`RoundRobinPanel.tsx`)**: live `RR Pointer`, dispatched job count, cumulative wheel steps, circular cabin usage distribution bars (`C-01 → C-12 → C-01`), and automatic skipping of occupied, reserved, or maintenance cabins.
- **Ground Boarding Station**: animated roller shutter, striped boom barrier, optical obstacle curtain status, and scale weight readout (`2,500 kg` max).
- **Complete Workflows**: Park Vehicle (Round Robin auto-assign or manual cabin picker, Indian reg validation, weight check), Retrieve Vehicle (live fee estimate & shortest CW/CCW path), Reserve Cabin, Find Next RR Slot, Locate Vehicle, Cancel Reservation, live step tracker, and parked vehicle directory.
- **Safety Systems**: obstacle detection simulation (pauses wheel rotation), weight-limit gauge, wheel brake E-stop lock/release, entry gate & barrier status, and acknowledgeable maintenance alerts.

### Settings & Accessibility (`/settings`)
- Large buttons & text mode (`118.75%` scale), High-contrast pure-black AAA mode, Reduced Motion, Wheelchair Priority assist, Haptics, Voice test, Simulation Speed (`1×`/`2×`/`4×`), Live Traffic, display name customization, and Reset Demo Data.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Build & Quality Checks

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Project Structure

```text
src/
├── components/
│   ├── home/       # BuildingSchematic digital twin (Lift + mini rotating Giant Wheel)
│   ├── layout/     # AppShell (sidebar, topbar, mobile bottom nav), PageHeader
│   ├── lift/       # LiftShaft, LiftStatus, LiftControls, liftHooks
│   ├── parking/    # GiantWheelTower, RoundRobinPanel, ParkingPanels, SafetyPanel, VehicleSprite, NumberPlate, parkingHelpers
│   ├── sheets/     # SheetHost, ParkingForms (park/retrieve/reserve/find/locate/cancel)
│   └── ui/         # Button, Sheet/ConfirmHost, Toaster, Toggle, primitives, tones, icons
├── engine/         # Pure simulation logic: liftEngine.ts (SCAN), parkingEngine.ts (Round Robin Rotary)
├── hooks/          # useSimulation (live ticks & clock)
├── lib/            # speech.ts (Web Speech API), utils.ts
├── pages/          # HomePage, LiftPage, ParkingPage, SettingsPage
└── store/          # liftStore, parkingStore, notificationStore, settingsStore, uiStore
```
