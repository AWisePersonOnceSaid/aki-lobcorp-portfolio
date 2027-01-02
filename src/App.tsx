import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AdminDashboard } from './components/admin/AdminDashboard'
import { DontTouchMeOverlay } from './components/DontTouchMeOverlay'
import { LoadingScreen } from './components/LoadingScreen'
import { MainFacilityHub } from './components/MainFacilityHub'
import { OrientationGate } from './components/OrientationGate'
import { TopHudBar } from './components/TopHudBar'
import { FacilityProvider } from './context/FacilityContext'
import { useFacility } from './context/useFacility'

function FacilityShell() {
  const { shouldBlockOrientation, viewport, phase } = useFacility()

  // Core System 1: Strictly gate mobile/touch devices while in landscape phone mode
  if (shouldBlockOrientation) {
    return <OrientationGate viewport={viewport} />
  }

  return (
    <>
      <div id="facility-shell-root" className="min-h-screen bg-[#0A0A0A] text-[#F4F39E]">
        {/* Global top-right HUD pinned inside the Facility Hub */}
        {phase === 'hub' && <TopHudBar />}

        {/* Authentic Lobotomy Corp Title Screen -> Main Facility Hub */}
        {phase === 'loading' ? <LoadingScreen /> : <MainFacilityHub />}
      </div>

      {/* Don't Touch Me (O-05-47) full-screen glass crack & crash overlay */}
      <DontTouchMeOverlay />
    </>
  )
}

export default function App() {
  return (
    <FacilityProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="*" element={<FacilityShell />} />
        </Routes>
      </BrowserRouter>
    </FacilityProvider>
  )
}
