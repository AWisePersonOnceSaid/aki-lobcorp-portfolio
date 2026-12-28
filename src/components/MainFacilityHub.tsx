import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../context/useFacility'
import type { CommissionTier, DepartmentId, GalleryItem } from '../data/portfolioData'
import { AngelaDialogueOverlay } from './AngelaDialogueOverlay'
import { ContainmentWorkModal } from './ContainmentWorkModal'
import { FacilityBackdrop } from './FacilityBackdrop'
import { FacilityFooter } from './FacilityFooter'
import { FacilityMiniNav } from './FacilityMiniNav'
import { GalleryLightboxModal } from './GalleryLightboxModal'
import { LayerDividerBanner, TreeCircuitStem } from './LayerDividerBanner'
import { OrdealBanner } from './OrdealBanner'
import { SephirotMiniMap } from './SephirotMiniMap'
import { CentralCommandSection } from './departments/CentralCommandSection'
import { ControlTeamSection } from './departments/ControlTeamSection'
import { DisciplinaryTeamSection } from './departments/DisciplinaryTeamSection'
import { ExtractionTeamSection } from './departments/ExtractionTeamSection'
import { InformationTeamSection } from './departments/InformationTeamSection'
import { RecordTeamSection } from './departments/RecordTeamSection'
import { SafetyTeamSection } from './departments/SafetyTeamSection'
import { TrainingTeamSection } from './departments/TrainingTeamSection'
import { WelfareTeamSection } from './departments/WelfareTeamSection'
import { LaverneStage } from './laverne/LaverneStage'

const DEPARTMENT_ORDER: DepartmentId[] = [
  'control',
  'information',
  'safety',
  'training',
  'central',
  'welfare',
  'disciplinary',
  'record',
  'extraction',
]

/**
 * Main scrollable Lobotomy Corporation Facility Hub aligned to all 3 canon
 * Sephirot Tree layers:
 * - ASIYAH LAYER (Yellow): Malkuth (Profile) -> Yesod (Pricing) -> Netzach (TOS) & Hod (How to Order)
 * - BRIAH LAYER (Green): Tiphereth (Gallery) -> Chesed (Queue / Jukebox) & Gebura (Anonymous Doodle)
 * - ATZILUTH LAYER (Silver/White): Hokma (Comments Bulletin) -> Binah (Contact & Socials)
 */
export function MainFacilityHub() {
  const {
    deviceMode,
    supportsLaverne,
    showSprite,
    instantView,
    plainMode,
    triggerOrdeal,
    activeDialogue,
    closeDialogue,
  } = useFacility()

  const [activeDepartment, setActiveDepartment] = useState<DepartmentId>('control')
  const [selectedTier, setSelectedTier] = useState<CommissionTier | null>(null)
  const [lightboxState, setLightboxState] = useState<{
    items: GalleryItem[]
    index: number
  } | null>(null)

  const ordealSentinelRef = useRef<HTMLDivElement | null>(null)

  const handleJumpToDepartment = useCallback(
    (deptId: DepartmentId) => {
      setActiveDepartment(deptId)
      const target = document.getElementById(`dept-${deptId}`)
      if (target) {
        target.scrollIntoView({
          behavior: instantView || plainMode ? 'auto' : 'smooth',
          block: 'start',
        })
      }
    },
    [instantView, plainMode],
  )

  useEffect(() => {
    const elements = DEPARTMENT_ORDER.map((id) => document.getElementById(`dept-${id}`)).filter(
      (el): el is HTMLElement => el !== null,
    )
    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        const top = visible[0]
        if (top) {
          const dept = top.target.getAttribute('data-department') as DepartmentId | null
          if (dept) setActiveDepartment(dept)
        }
      },
      {
        rootMargin: '-120px 0px -45% 0px',
        threshold: [0.1, 0.3, 0.55],
      },
    )

    for (const el of elements) {
      observer.observe(el)
    }

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const sentinel = ordealSentinelRef.current
    if (!sentinel || instantView || plainMode) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry?.isIntersecting) {
          triggerOrdeal('auto')
          observer.disconnect()
        }
      },
      {
        rootMargin: '0px 0px -15% 0px',
        threshold: 0.1,
      },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [instantView, plainMode, triggerOrdeal])

  const handleOpenLightbox = useCallback((item: GalleryItem, filteredList: GalleryItem[]) => {
    const idx = Math.max(
      0,
      filteredList.findIndex((entry) => entry.id === item.id),
    )
    setLightboxState({ items: filteredList, index: idx })
  }, [])

  return (
    <div id="main-facility-hub" className="relative min-h-screen w-full pt-[96px] text-[#F4F39E]">
      {/* Official Asiyah -> Briah -> Atziluth Scrolling Layer Backgrounds */}
      <FacilityBackdrop />

      {/* Sticky 3-Layer Sephirot Mini-Nav Bar */}
      <FacilityMiniNav activeDepartment={activeDepartment} onJump={handleJumpToDepartment} />

      {/* Sleek Clickable Sephirot Tree Mini-Map on Wide Desktops */}
      <SephirotMiniMap activeDepartment={activeDepartment} onJump={handleJumpToDepartment} />

      {/* Main Scrollable 3-Layer Sephirot Tree Canvas */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Continuous Subtle Glowing Tree-of-Life Spine Line down the Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 bottom-36 left-1/2 -z-10 hidden w-px -translate-x-1/2 lg:block"
          style={{
            background:
              'linear-gradient(180deg, rgba(244,243,158,0.45) 0%, rgba(157,124,244,0.35) 22%, rgba(42,227,132,0.4) 48%, rgba(59,130,246,0.38) 66%, rgba(226,232,240,0.4) 84%, rgba(212,175,55,0.42) 100%)',
            boxShadow: '0 0 14px rgba(244,243,158,0.22)',
          }}
        />

        {/* ============================================================
            LAYER 01: ASIYAH LAYER (Top — Yellow)
           ============================================================ */}
        <LayerDividerBanner
          id="layer-asiyah"
          layerIndex="01"
          title="ASIYAH LAYER"
          subtitle="Control (Malkuth) • Information (Yesod) • Safety (Netzach) & Training (Hod)"
          accent="#F4F39E"
          glow="rgba(244, 243, 158, 0.35)"
          bgTint="rgba(20, 20, 12, 0.94)"
        />

        {/* 1. Top Center — CONTROL TEAM (Malkuth) */}
        <ControlTeamSection onJump={handleJumpToDepartment} />

        <TreeCircuitStem color="#F4F39E" endColor="#9D7CF4" variant="straight" />

        {/* 2. Upper Center — INFORMATION TEAM (Yesod — Pricing Containment Units) */}
        <InformationTeamSection onSelectTier={setSelectedTier} />

        {/* First-scroll Ordeal trigger sentinel right after Information Team */}
        <div
          ref={ordealSentinelRef}
          id="ordeal-scroll-sentinel"
          aria-hidden="true"
          className="h-1 w-full"
        />

        <TreeCircuitStem
          color="#9D7CF4"
          variant="split"
          leftColor="#35C97B"
          rightColor="#E68430"
        />

        {/* 3. Lower Asiyah Balanced 2-Column Row: Safety (Netzach, Left) & Training (Hod, Right) */}
        <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:mt-0 lg:grid-cols-2">
          <SafetyTeamSection />
          <TrainingTeamSection onJump={handleJumpToDepartment} />
        </div>

        <TreeCircuitStem
          color="#2AE384"
          variant="merge"
          leftColor="#35C97B"
          rightColor="#E68430"
        />

        {/* ============================================================
            LAYER 02: BRIAH LAYER (Middle — Green)
           ============================================================ */}
        <div className="mt-8 lg:mt-2">
          <LayerDividerBanner
            id="layer-briah"
            layerIndex="02"
            title="BRIAH LAYER"
            subtitle="Central Command (Tiphereth) • Welfare (Chesed) & Disciplinary (Gebura)"
            accent="#2AE384"
            glow="rgba(42, 227, 132, 0.36)"
            bgTint="rgba(9, 22, 15, 0.94)"
          />
        </div>

        {/* 4. Center Full-Width — CENTRAL COMMAND TEAM (Tiphereth — Gold Gallery) */}
        <CentralCommandSection onOpenLightbox={handleOpenLightbox} />

        <TreeCircuitStem
          color="#EAB308"
          variant="split"
          leftColor="#3B82F6"
          rightColor="#E63946"
        />

        {/* 5. Lower Briah Balanced 2-Column Row: Welfare (Chesed, Left) & Disciplinary (Gebura, Right) */}
        <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:mt-0 lg:grid-cols-2">
          <WelfareTeamSection onJump={handleJumpToDepartment} />
          <DisciplinaryTeamSection />
        </div>

        <TreeCircuitStem
          color="#E2E8F0"
          variant="merge"
          leftColor="#3B82F6"
          rightColor="#E63946"
        />

        {/* ============================================================
            LAYER 03: ATZILUTH LAYER (Very Bottom — Silver/White)
           ============================================================ */}
        <div className="mt-8 lg:mt-2">
          <LayerDividerBanner
            id="layer-atziluth"
            layerIndex="03"
            title="ATZILUTH LAYER"
            subtitle="Record Team (Hokma — Comments Bulletin) • Extraction Team (Binah — Contact & Socials)"
            accent="#E2E8F0"
            glow="rgba(226, 232, 240, 0.36)"
            bgTint="rgba(15, 19, 24, 0.94)"
          />
        </div>

        {/* 6. Full-Width — RECORD TEAM (Hokma — Anonymous Feedback Bulletin) */}
        <RecordTeamSection />

        <TreeCircuitStem color="#CBD5E1" endColor="#D4AF37" variant="straight" />

        {/* 7. Full-Width — EXTRACTION TEAM (Binah — Contact & Socials) */}
        <div className="mt-4 lg:mt-0">
          <ExtractionTeamSection />
        </div>

        {/* Bottom Facility Footer */}
        <FacilityFooter />
      </main>

      {/* Containment Unit "Work" Mini-Game Modal */}
      {selectedTier && (
        <ContainmentWorkModal
          tier={selectedTier}
          pauseEscape={Boolean(lightboxState)}
          onInspectArtwork={(item) => setLightboxState({ items: [item], index: 0 })}
          onClose={() => setSelectedTier(null)}
          onOrderClick={handleJumpToDepartment}
        />
      )}

      {/* Full-Screen Gallery Lightbox Viewer */}
      {lightboxState && (
        <GalleryLightboxModal
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onChangeIndex={(nextIndex) =>
            setLightboxState((prev) => (prev ? { ...prev, index: nextIndex } : null))
          }
          onClose={() => setLightboxState(null)}
        />
      )}

      {/* Desktop (Full) & Tablet >=768px Landscape (Lite Touch Mode) Laverne Rig & Ordeals */}
      {!plainMode && supportsLaverne && showSprite && (
        <LaverneStage liteMode={deviceMode === 'tablet'} />
      )}

      {/* DAWN OF CRIMSON/AMBER/GREEN/VIOLET Ordeal Cutscene & Suppression Strip */}
      {!plainMode && <OrdealBanner />}

      {/* Day 19-Style Angela Visual Novel Dialogue Overlay */}
      {activeDialogue && (
        <AngelaDialogueOverlay
          key={activeDialogue.id}
          lines={activeDialogue.lines}
          dayLabel={activeDialogue.dayLabel}
          onComplete={closeDialogue}
        />
      )}
    </div>
  )
}
