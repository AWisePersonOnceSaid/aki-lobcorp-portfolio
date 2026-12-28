import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../context/useFacility'
import type { CommissionTier, DepartmentId, GalleryItem } from '../data/portfolioData'
import { AngelaDialogueOverlay } from './AngelaDialogueOverlay'
import { ContainmentWorkModal } from './ContainmentWorkModal'
import { FacilityBackdrop } from './FacilityBackdrop'
import { FacilityMiniNav } from './FacilityMiniNav'
import { GalleryLightboxModal } from './GalleryLightboxModal'
import { OrdealBanner } from './OrdealBanner'
import { ControlTeamSection } from './departments/ControlTeamSection'
import { InformationTeamSection } from './departments/InformationTeamSection'
import { SecurityTeamSection } from './departments/SecurityTeamSection'
import { TrainingTeamSection } from './departments/TrainingTeamSection'
import { WelfareTeamSection } from './departments/WelfareTeamSection'
import { LaverneStage } from './laverne/LaverneStage'

const DEPARTMENT_ORDER: DepartmentId[] = ['control', 'information', 'security', 'welfare', 'training']

/**
 * Main scrollable Lobotomy Corporation Facility Hub portfolio page.
 * Houses the 4 Asiyah Departments, sticky jump navigation, Containment Unit
 * Work mini-game modal, Gallery Lightbox, Ordeal banner, Angela VN overlay,
 * and strictly PC-only interactive Agent Laverne page doll + roaming Ordeals.
 */
export function MainFacilityHub() {
  const {
    deviceMode,
    supportsLaverne,
    showSprite,
    instantView,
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
          behavior: instantView ? 'auto' : 'smooth',
          block: 'start',
        })
      }
    },
    [instantView],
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
        threshold: [0.15, 0.35, 0.6],
      },
    )

    for (const el of elements) {
      observer.observe(el)
    }

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const sentinel = ordealSentinelRef.current
    if (!sentinel || instantView) return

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
  }, [instantView, triggerOrdeal])

  const handleOpenLightbox = useCallback((item: GalleryItem, filteredList: GalleryItem[]) => {
    const idx = Math.max(
      0,
      filteredList.findIndex((entry) => entry.id === item.id),
    )
    setLightboxState({ items: filteredList, index: idx })
  }, [])

  return (
    <div id="main-facility-hub" className="relative min-h-screen w-full pt-14 text-[#F4F39E]">
      {/* Official Asiyah -> Briah -> Atziluth Scrolling Layer Backgrounds */}
      <FacilityBackdrop />

      {/* Sticky 4-Department Mini-Nav Bar */}
      <FacilityMiniNav activeDepartment={activeDepartment} onJump={handleJumpToDepartment} />

      {/* Main Scrollable Facility Canvas */}
      <main className="relative z-10 mx-auto max-w-7xl space-y-16 px-4 py-8 sm:space-y-20 sm:px-6 sm:py-10 lg:px-8">
        <ControlTeamSection onJump={handleJumpToDepartment} />
        <InformationTeamSection onSelectTier={setSelectedTier} />

        <div
          ref={ordealSentinelRef}
          id="ordeal-scroll-sentinel"
          aria-hidden="true"
          className="h-2 w-full"
        />

        <SecurityTeamSection onOpenLightbox={handleOpenLightbox} />
        <WelfareTeamSection />
        <TrainingTeamSection />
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
      {supportsLaverne && showSprite && <LaverneStage liteMode={deviceMode === 'tablet'} />}

      {/* DAWN OF CRIMSON Ordeal Cutscene & Suppression Strip */}
      <OrdealBanner />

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
