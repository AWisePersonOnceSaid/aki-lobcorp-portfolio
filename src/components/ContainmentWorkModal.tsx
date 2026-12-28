import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Expand, FileText, MessageSquare, Sparkles, X } from 'lucide-react'
import { useFacility } from '../context/useFacility'
import {
  LOBCORP_ASSETS,
  RISK_STYLES,
  WORK_TYPES,
  type CommissionTier,
  type DepartmentId,
  type GalleryItem,
  type WorkType,
} from '../data/portfolioData'
import { assetUrl } from '../utils/assetUrl'
import type { WorkOutcome } from '../utils/soundEngine'
import { AbnormalityDetailsView } from './AbnormalityDetailsView'
import { LaverneCompositePreview } from './LaverneCompositePreview'
import { QliphothCounterBox } from './QliphothCounterBox'

type BoxRoll = 'pe' | 'ne'

interface OutcomeMeta {
  outcome: WorkOutcome
  iconSrc: string
  color: string
  bgTint: string
  headline: string
  flavorLog: (verb: string, tier: CommissionTier, peCount: number, neCount: number) => string
}

const OUTCOME_CONFIG: Record<WorkOutcome, OutcomeMeta> = {
  GOOD: {
    outcome: 'GOOD',
    iconSrc: LOBCORP_ASSETS.ui.workGood,
    color: '#1EF232',
    bgTint: 'rgba(18, 48, 24, 0.84)',
    headline: 'WORK RESULT: GOOD',
    flavorLog: (verb, tier, pe, ne) =>
      `GOOD RESULT (+${pe} PE / -${ne} NE): ${verb} work on [${tier.risk}] ${tier.title} succeeded cleanly! Pricing dossier unlocked.`,
  },
  NORMAL: {
    outcome: 'NORMAL',
    iconSrc: LOBCORP_ASSETS.ui.workNormal,
    color: '#F7E82B',
    bgTint: 'rgba(46, 40, 12, 0.86)',
    headline: 'WORK RESULT: NORMAL',
    flavorLog: (verb, tier, pe, ne) =>
      `NORMAL RESULT (+${pe} PE / -${ne} NE): ${verb} work stabilized [${tier.risk}] ${tier.title}. Standard pricing dossier unlocked.`,
  },
  BAD: {
    outcome: 'BAD',
    iconSrc: LOBCORP_ASSETS.ui.workBad,
    color: '#E61E2A',
    bgTint: 'rgba(58, 12, 16, 0.88)',
    headline: 'WORK RESULT: BAD',
    flavorLog: (verb, tier, pe, ne) =>
      `BAD RESULT (+${pe} PE / -${ne} NE): ${verb} work went sideways—Laverne spilled Parasite Tree sap on the console! Manager override: [${tier.risk}] pricing unlocked anyway!`,
  },
}

const ROLL_TOTAL_MS = 1450
const RESULT_STAMP_MS = 1050

interface ContainmentWorkModalProps {
  tier: CommissionTier
  pauseEscape?: boolean
  onInspectArtwork?: (item: GalleryItem) => void
  onClose: () => void
  onOrderClick: (dept: DepartmentId) => void
}

/**
 * Authentic in-game Lobotomy Corporation Containment Unit Modal (modeled on Room 27 / O-03-03):
 * - Real yellow-outlined mechanical chassis (`containment_frame_yellow.png`)
 * - Real containment room interior (`isolate_room_1..3.jpg`) inside the cutout
 * - Top-left tilted Risk Badge overlapping the neon-green `+N` PE-Box square
 * - Top hazard-striped title beam (`O-03-07 // FULL-BODY CHIBI`)
 * - Top-right `QliphothCounterBox` with number centered inside the green circle
 * - Left pillar tube: red NE-Boxes stack DOWN from top, green PE-Boxes stack UP from bottom
 * - Right mechanical gear peeking out with active Work Icon centered inside the gear hub
 * - Switches seamlessly into the orange/amber Ref 5 `ABNORMALITY DETAILS` dossier once unlocked
 */
export function ContainmentWorkModal({
  tier,
  pauseEscape = false,
  onInspectArtwork,
  onClose,
  onOrderClick,
}: ContainmentWorkModalProps) {
  const {
    unlockedTiers,
    unlockTier,
    instantView,
    plainMode,
    startWorkEvent,
    clearWorkEvent,
    playSfx,
    portfolioData,
  } = useFacility()

  const fastUnlock = instantView || plainMode
  const isClassified = Boolean(tier.locked)
  const isUnlocked = Boolean(unlockedTiers[tier.id] || (fastUnlock && !isClassified))

  const [viewMode, setViewMode] = useState<'containment' | 'details'>('containment')
  const [phase, setPhase] = useState<'idle' | 'rolling' | 'stamping'>('idle')
  const [activeWorkType, setActiveWorkType] = useState<WorkType | null>(null)
  const [brokenExampleUrl, setBrokenExampleUrl] = useState<string | null>(null)
  const [rolls, setRolls] = useState<BoxRoll[]>(() =>
    isUnlocked ? Array.from({ length: tier.maxPeBoxes }, () => 'pe') : [],
  )
  const [lastOutcome, setLastOutcome] = useState<WorkOutcome | null>(null)
  const [workLogLine, setWorkLogLine] = useState<string>(() => {
    if (isClassified) {
      return `Containment Unit ${tier.unitCode} is sealed under ALEPH R&D lock.`
    }
    if (isUnlocked) {
      return `Dossier for [${tier.risk}] ${tier.title} is unlocked — inspect pricing below or open ABNORMALITY DETAILS.`
    }
    return `Select Instinct, Insight, Attachment, or Repression to roll ${tier.maxPeBoxes} PE/NE-Boxes on ${tier.unitCode}.`
  })

  const timersRef = useRef<number[]>([])

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id)
    }
    timersRef.current = []
  }

  useEffect(() => {
    return () => {
      clearAllTimers()
      clearWorkEvent()
    }
  }, [clearWorkEvent])

  useEffect(() => {
    if (pauseEscape) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, pauseEscape])

  const riskStyle = RISK_STYLES[tier.risk]
  const peCount = rolls.filter((r) => r === 'pe').length
  const neCount = rolls.filter((r) => r === 'ne').length
  const isBusy = phase === 'rolling' || phase === 'stamping'
  const showBadShake = phase === 'stamping' && lastOutcome === 'BAD'

  // Pick a consistent official room interior for this tier
  const roomSrc = useMemo(() => {
    const idx = Math.max(
      0,
      portfolioData.commissionTiers.findIndex((t) => t.id === tier.id),
    )
    return LOBCORP_ASSETS.ui.isolateRooms[idx % LOBCORP_ASSETS.ui.isolateRooms.length]
  }, [portfolioData.commissionTiers, tier.id])

  const activeWorkMeta = useMemo(
    () => WORK_TYPES.find((w) => w.id === activeWorkType) ?? WORK_TYPES[1],
    [activeWorkType],
  )

  const handleRunWork = (workType: WorkType) => {
    if (isBusy) return
    const workMeta = WORK_TYPES.find((w) => w.id === workType)
    const verb = workMeta?.verb ?? 'Insight'

    clearAllTimers()
    setActiveWorkType(workType)
    setLastOutcome(null)
    setRolls([])

    startWorkEvent({
      tierId: tier.id,
      unitCode: tier.unitCode,
      tierTitle: tier.title,
      risk: tier.risk,
      workType,
    })

    if (isClassified) {
      setPhase('stamping')
      setLastOutcome('BAD')
      playSfx('workBad')
      setWorkLogLine(
        `Agent initiated ${verb} work on [ALEPH] ${tier.title}... Containment seal rejected access!`,
      )
      const t = window.setTimeout(() => {
        setPhase('idle')
        setActiveWorkType(null)
        clearWorkEvent()
        setWorkLogLine(
          'ACCESS DENIED: Future 3D / Special Requests remain locked while Aki levels up 3D skills!',
        )
      }, 1150)
      timersRef.current.push(t)
      return
    }

    if (fastUnlock) {
      setRolls(Array.from({ length: tier.maxPeBoxes }, () => 'pe'))
      setLastOutcome('GOOD')
      unlockTier(tier.id)
      setPhase('idle')
      setActiveWorkType(null)
      clearWorkEvent()
      playSfx('workGood')
      setWorkLogLine(
        `[${plainMode ? 'PLAIN MODE' : 'INSTANT VIEW'}] ${verb} work completed on [${tier.risk}] ${tier.title} (+${tier.maxPeBoxes} PE).`,
      )
      return
    }

    // Randomized per-box roll: weighted across GOOD / NORMAL / BAD so visitors experience real LobCorp tension
    const moodRoll = Math.random()
    const successChance =
      moodRoll < 0.45
        ? 0.72 + Math.random() * 0.22
        : moodRoll < 0.78
          ? 0.45 + Math.random() * 0.22
          : 0.16 + Math.random() * 0.22

    const sequence: BoxRoll[] = Array.from({ length: tier.maxPeBoxes }, () =>
      Math.random() < successChance ? 'pe' : 'ne',
    )
    const finalPe = sequence.filter((b) => b === 'pe').length
    const finalNe = sequence.length - finalPe
    const finalOutcome: WorkOutcome =
      finalPe >= tier.goodMin ? 'GOOD' : finalPe >= tier.normalMin ? 'NORMAL' : 'BAD'

    setPhase('rolling')
    setWorkLogLine(`Agent initiated ${verb} work on [${tier.risk}] ${tier.title}...`)

    const stepMs = Math.max(55, Math.floor(ROLL_TOTAL_MS / tier.maxPeBoxes))
    let runningPe = 0

    sequence.forEach((roll, idx) => {
      const t = window.setTimeout(() => {
        if (roll === 'pe') {
          runningPe += 1
          playSfx('peBoxTick', runningPe)
        } else {
          playSfx('neBoxTick')
        }
        setRolls((prev) => [...prev, roll])
      }, (idx + 1) * stepMs)
      timersRef.current.push(t)
    })

    const stampAt = tier.maxPeBoxes * stepMs + 80
    const stampTimer = window.setTimeout(() => {
      setPhase('stamping')
      setLastOutcome(finalOutcome)
      startWorkEvent({
        tierId: tier.id,
        unitCode: tier.unitCode,
        tierTitle: tier.title,
        risk: tier.risk,
        workType,
        outcome: finalOutcome,
      })

      if (finalOutcome === 'GOOD') playSfx('workGood')
      else if (finalOutcome === 'NORMAL') playSfx('workNormal')
      else playSfx('workBad')

      setWorkLogLine(OUTCOME_CONFIG[finalOutcome].flavorLog(verb, tier, finalPe, finalNe))
    }, stampAt)
    timersRef.current.push(stampTimer)

    // Always unlock pricing details right after the ~1-second stamp (even on BAD!)
    const unlockTimer = window.setTimeout(() => {
      unlockTier(tier.id)
      setPhase('idle')
      setActiveWorkType(null)
      clearWorkEvent()
    }, stampAt + RESULT_STAMP_MS)
    timersRef.current.push(unlockTimer)
  }

  const stampMeta = lastOutcome ? OUTCOME_CONFIG[lastOutcome] : null

  // In-game pillar layout: NE-Boxes (red) stack DOWN from top, PE-Boxes (green) stack UP from bottom!
  const remainingEmpty = Math.max(0, tier.maxPeBoxes - peCount - neCount)
  const canViewDetails = !isClassified && isUnlocked && phase === 'idle'
  const showDetailsView = viewMode === 'details' && canViewDetails

  return (
    <div
      id="containment-work-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="containment-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 sm:p-6 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={`relative my-auto w-full ${
          showDetailsView ? 'max-w-5xl' : 'max-w-3xl'
        } ${showBadShake ? 'animate-bad-shake' : ''}`}
      >
        {showDetailsView ? (
          <AbnormalityDetailsView
            tier={tier}
            portfolioData={portfolioData}
            onBackToContainment={() => setViewMode('containment')}
            onClose={onClose}
            onOrderClick={onOrderClick}
            onInspectArtwork={onInspectArtwork}
            playSfx={playSfx}
          />
        ) : (
          <>
            {/* Top-Right Modal Controls floating cleanly outside the containment frame */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[11px] uppercase">
              <span className="text-[#A9A86D]">
                CONTAINMENT CHAMBER // <span className="text-[#F4F39E]">{tier.unitCode}</span>
              </span>
              <div className="flex items-center gap-2">
                {canViewDetails && (
                  <button
                    id="containment-details-toggle"
                    type="button"
                    onClick={() => {
                      playSfx('click')
                      setViewMode('details')
                    }}
                    className="clip-chamfer-sm inline-flex cursor-pointer items-center gap-1.5 border border-[#FF7A22] bg-[#FF7A22]/18 px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-[#FF9E4F] transition-colors hover:bg-[#FF7A22] hover:text-[#0A0A0A]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>ABNORMALITY DETAILS</span>
                  </button>
                )}
                <button
                  id="containment-modal-close"
                  type="button"
                  onClick={onClose}
                  aria-label="Close Containment Unit"
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-[#5C5B44] bg-[#151511] px-2.5 py-1 text-[11px] font-bold text-[#F4F39E] transition-colors hover:border-[#E61E2A] hover:bg-[#E61E2A] hover:text-[#0A0A0A]"
                >
                  <span>CLOSE [ESC]</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

        {/* ================================================================
            AUTHENTIC IN-GAME CONTAINMENT BOX (1100:756 frame silhouette)
           ================================================================ */}
        <div className="relative mx-auto w-full max-w-[700px] sm:pr-10">
          <div className="relative aspect-[1100/756] w-full select-none">
            {/* Right Mechanical Gear Peeking Behind Right Frame Edge (like image_2.png!) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[54%] -right-[9%] z-0 hidden h-[36%] w-[25%] -translate-y-1/2 items-center justify-center sm:flex"
            >
              <img
                src={assetUrl(LOBCORP_ASSETS.ui.gearYellowOutline)}
                alt=""
                className={`h-full w-full object-contain ${isBusy ? 'animate-spin' : ''}`}
                style={{ animationDuration: '6s' }}
              />
              <img
                src={assetUrl(activeWorkMeta.iconSrc)}
                alt=""
                className="absolute h-[42%] w-[42%] object-contain opacity-90"
              />
            </div>

            {/* REAL IN-GAME CONTAINMENT ROOM INTERIOR (tucked inside frame cutout) */}
            <div
              className="absolute z-10 overflow-hidden bg-[#0A0C0A]"
              style={{
                left: '19.5%',
                right: '7.5%',
                top: '26%',
                bottom: '8.5%',
              }}
            >
              <img
                src={assetUrl(roomSrc)}
                alt="Lobotomy Corporation Containment Room Interior"
                className={`h-full w-full object-cover ${
                  isClassified ? 'brightness-40 saturate-50' : 'brightness-85'
                }`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />

              {/* Subject / Active Work / GOOD-NORMAL-BAD Stamp inside the actual room */}
              {phase === 'stamping' && stampMeta ? (
                <div
                  id="work-result-stamp"
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center border-2 px-4 text-center backdrop-blur-[1px]"
                  style={{
                    borderColor: stampMeta.color,
                    backgroundColor: stampMeta.bgTint,
                  }}
                >
                  <div className="animate-work-stamp flex flex-col items-center">
                    <img
                      src={assetUrl(stampMeta.iconSrc)}
                      alt={stampMeta.headline}
                      className="h-20 w-20 object-contain drop-shadow-[0_0_22px_rgba(0,0,0,0.95)] sm:h-24 sm:w-24"
                    />
                    <div
                      className="mt-2 bg-[#0A0A0A]/92 px-4 py-1 font-display text-xl font-bold tracking-[0.14em] uppercase sm:text-2xl"
                      style={{ color: stampMeta.color }}
                    >
                      {stampMeta.headline}
                    </div>
                    {!isClassified && (
                      <div className="mt-1 bg-[#0A0A0A]/90 px-2.5 py-0.5 font-mono text-xs font-bold text-[#F4F39E]">
                        +{peCount} PE-BOXES • -{neCount} NE-BOXES
                      </div>
                    )}
                  </div>
                </div>
              ) : isClassified ? (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#180709]/72 px-5 text-center">
                  <img
                    src={assetUrl(LOBCORP_ASSETS.ui.lockIcon)}
                    alt="Classified Lock"
                    className="h-14 w-auto object-contain drop-shadow-[0_0_14px_rgba(230,30,42,0.9)]"
                  />
                  <div className="mt-2 font-display text-xl font-bold tracking-[0.12em] text-[#E61E2A] uppercase sm:text-2xl">
                    ALEPH CONTAINMENT SEALED
                  </div>
                  <p className="mt-1.5 max-w-sm font-mono text-[11px] leading-relaxed text-[#F5D3D6]">
                    {tier.description}
                  </p>
                </div>
              ) : (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-between px-6 py-3.5 sm:px-8 sm:py-4">
                  {/* Top floating in-game work observation tag */}
                  <div className="self-center border border-[#F4F39E]/80 bg-[#0A0A0A]/85 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-[#F4F39E] uppercase">
                    {phase === 'rolling'
                      ? `${activeWorkMeta.label} WORK ACTIVE (${rolls.length}/${tier.maxPeBoxes})`
                      : isUnlocked
                        ? 'DOSSIER UNLOCKED — PRICING BELOW'
                        : `AWAITING WORK (${tier.maxPeBoxes} BOXES)`}
                  </div>

                  {/* Center Character / Specimen inside Room 27 */}
                  <div className="flex min-h-0 w-full flex-1 items-center justify-center py-1">
                    {tier.example_image_url && brokenExampleUrl !== tier.example_image_url ? (
                      <button
                        id="containment-example-artwork-btn"
                        type="button"
                        onClick={() => {
                          if (!onInspectArtwork || !tier.example_image_url) return
                          playSfx('click')
                          onInspectArtwork({
                            id: `tier-example-${tier.id}`,
                            code: tier.unitCode,
                            title: `${tier.title} — Example Artwork`,
                            category: tier.sampleCategory,
                            riskTag: tier.risk,
                            year: '2026',
                            medium: `${tier.risk} Commission Tier // ${tier.background}`,
                            description: tier.description || tier.samplePreviewNote,
                            imageUrl: tier.example_image_url,
                          })
                        }}
                        title="Click to inspect artwork full-size"
                        className="group relative flex h-full max-h-56 w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4F39E] sm:max-h-64"
                      >
                        <img
                          src={assetUrl(tier.example_image_url)}
                          alt={`${tier.title} example artwork`}
                          loading="lazy"
                          decoding="async"
                          onError={() => setBrokenExampleUrl(tier.example_image_url ?? null)}
                          className="max-h-full max-w-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.92)] transition-transform duration-200 group-hover:scale-105"
                        />
                        {onInspectArtwork && (
                          <span className="pointer-events-none absolute right-1 bottom-1 inline-flex items-center gap-1 border border-[#F4F39E]/70 bg-[#0A0A0A]/85 px-2 py-0.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#F4F39E] uppercase opacity-80 transition-opacity group-hover:opacity-100">
                            <Expand className="h-3 w-3" />
                            <span>Inspect</span>
                          </span>
                        )}
                      </button>
                    ) : tier.useLaverneRigPreview ? (
                      <LaverneCompositePreview
                        className="h-36 w-36 sm:h-48 sm:w-48 drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                        label={`${tier.title} containment chamber preview`}
                      />
                    ) : (
                      <div className="flex flex-col items-center bg-[#0A0A0A]/75 border border-[#F4F39E]/60 px-5 py-3 text-center backdrop-blur-[1px]">
                        <img
                          src={assetUrl(riskStyle.badgeSrc)}
                          alt={tier.risk}
                          className="h-12 w-auto object-contain"
                        />
                        <div className="mt-1.5 font-display text-lg font-bold tracking-[0.08em] text-[#F4F39E] uppercase">
                          {tier.title}
                        </div>
                        <div className="font-mono text-[10px] text-[#C8C794]">{tier.subtitle}</div>
                      </div>
                    )}
                  </div>

                  {/* Bottom chamber status bar */}
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="border border-[#F4F39E]/75 bg-[#0A0A0A]/88 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#F4F39E]">
                      GOOD &ge; {tier.goodMin} PE • NORMAL &ge; {tier.normalMin} PE
                    </span>
                    {stampMeta && (
                      <span
                        className="inline-flex items-center gap-1 border bg-[#0A0A0A]/90 px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{ borderColor: stampMeta.color, color: stampMeta.color }}
                      >
                        <img
                          src={assetUrl(stampMeta.iconSrc)}
                          alt=""
                          className="h-3.5 w-3.5 object-contain"
                        />
                        {stampMeta.outcome}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* REAL YELLOW-OUTLINED MECHANICAL CONTAINMENT FRAME OVERLAY */}
            <img
              src={assetUrl(LOBCORP_ASSETS.ui.containmentFrameYellow)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill drop-shadow-[0_14px_34px_rgba(0,0,0,0.9)]"
            />

            {/* TOP HAZARD-STRIPED TITLE BEAM sitting flush INSIDE the sloped black beam */}
            <div
              className="pointer-events-none absolute z-30 flex flex-col justify-between overflow-hidden"
              style={{
                left: '21.5%',
                right: '24%',
                top: '12.2%',
                height: '13.4%',
                transform: 'rotate(1.1deg)',
              }}
            >
              <div className="h-[4px] w-full hazard-yellow opacity-95" />
              <div className="flex flex-1 items-center justify-center bg-[#23221D]/95 px-2 text-center">
                <h2
                  id="containment-modal-title"
                  className="truncate font-display text-sm font-bold tracking-[0.08em] text-[#F4F39E] uppercase sm:text-lg"
                >
                  {tier.unitCode} — {tier.title}
                </h2>
              </div>
              <div className="h-[4px] w-full hazard-yellow opacity-95" />
            </div>

            {/* TOP-LEFT RISK BADGE fitted snugly inside the yellow-outlined top-left ear */}
            <img
              src={assetUrl(riskStyle.badgeSrc)}
              alt={`${tier.risk} Risk Level`}
              className="pointer-events-none absolute z-40 w-[12.2%] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
              style={{
                left: '2.1%',
                top: '2.4%',
                transform: 'rotate(2deg)',
              }}
            />
            <div
              id="modal-pe-counter"
              className={`pointer-events-none absolute z-35 flex h-[11.5%] w-[12%] flex-col items-center justify-center border-2 border-[#0A0A0A] font-display leading-none shadow-[0_0_0_2px_#F4F39E] ${
                isClassified || (phase === 'stamping' && lastOutcome === 'BAD')
                  ? 'bg-[#E61E2A] text-[#0A0A0A]'
                  : 'bg-[#1EE07E] text-[#0A0A0A]'
              }`}
              style={{
                left: '7.5%',
                top: '12.2%',
                transform: 'skewX(-5deg)',
              }}
            >
              <span className="text-lg font-bold tracking-tight sm:text-2xl">
                {isClassified ? '!!' : `+${peCount}`}
              </span>
              {!isClassified && neCount > 0 && (
                <span className="bg-[#0A0A0A] px-1 font-mono text-[8px] font-bold text-[#E61E2A]">
                  -{neCount} NE
                </span>
              )}
            </div>

            {/* TOP-RIGHT OFFICIAL ENKEPHALIN / QLIPHOTH PEDESTAL nested onto right frame shoulder */}
            <div
              className="pointer-events-none absolute z-40 w-[23.5%]"
              style={{
                right: '2.2%',
                top: '2.5%',
              }}
            >
              <QliphothCounterBox
                value={isClassified ? '0' : tier.maxPeBoxes}
                className="w-full"
                textClassName="text-base sm:text-xl"
                title={`Max ${tier.maxPeBoxes} PE/NE-Boxes`}
              />
            </div>

            {/* LEFT VERTICAL PILLAR PE/NE-BOX TUBE (NE red at TOP, PE green at BOTTOM — exact image_2.png!) */}
            <div
              id="pe-box-meter"
              aria-label="PE and NE-Box Roll Meter"
              className="absolute z-30 flex flex-col justify-between border border-[#F4F39E]/60 bg-[#0B0C0B]/95 px-[3px] py-1"
              style={{
                left: '10.6%',
                width: '8.4%',
                top: '28.5%',
                bottom: '12%',
              }}
            >
              {/* Red NE-Boxes stack DOWN from the top */}
              <div className="flex flex-col items-center gap-[2px]">
                {Array.from({ length: neCount }).map((_, idx) => (
                  <img
                    key={`ne-${idx}`}
                    src={assetUrl(LOBCORP_ASSETS.ui.neBoxRed)}
                    alt="NE-Box"
                    className="w-full max-w-[20px] object-contain animate-pe-orb drop-shadow-[0_0_4px_rgba(230,30,42,0.9)]"
                    style={{
                      height: `${Math.max(8, Math.min(18, Math.floor(175 / tier.maxPeBoxes)))}px`,
                    }}
                  />
                ))}
              </div>

              {/* Empty middle gap for unrolled boxes */}
              {remainingEmpty > 0 && (
                <div className="my-auto flex flex-col items-center gap-[2px] opacity-45">
                  {Array.from({ length: Math.min(remainingEmpty, 6) }).map((_, idx) => (
                    <img
                      key={`empty-${idx}`}
                      src={assetUrl(LOBCORP_ASSETS.ui.peCellEmpty)}
                      alt=""
                      aria-hidden="true"
                      className="w-[82%] max-w-[16px] object-contain"
                      style={{ height: '7px' }}
                    />
                  ))}
                </div>
              )}

              {/* Green PE-Boxes stack UP from the bottom */}
              <div className="flex flex-col-reverse items-center gap-[2px]">
                {Array.from({ length: peCount }).map((_, idx) => (
                  <img
                    key={`pe-${idx}`}
                    src={assetUrl(LOBCORP_ASSETS.ui.peBoxGreen)}
                    alt="PE-Box"
                    className="w-full max-w-[20px] object-contain animate-pe-orb drop-shadow-[0_0_4px_rgba(30,242,50,0.85)]"
                    style={{
                      height: `${Math.max(8, Math.min(18, Math.floor(175 / tier.maxPeBoxes)))}px`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Work Log Narration Line (directly beneath the containment box like image_2.png!) */}
        <div
          id="containment-work-log"
          aria-live="polite"
          className="mt-2 border border-[#4A4936] bg-[#080807]/95 px-4 py-2 text-center font-mono text-xs text-[#F4F39E] sm:text-[13px]"
        >
          <span>{workLogLine}</span>
          {isBusy && (
            <span className="ml-1.5 inline-block h-3.5 w-2 align-middle bg-[#1EF232] animate-cursor-blink" />
          )}
        </div>

        {/* 4 Official Work Protocol Buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WORK_TYPES.map((work) => {
            const isCurrent = isBusy && activeWorkType === work.id
            return (
              <button
                key={work.id}
                id={`work-btn-${work.id}`}
                type="button"
                disabled={isBusy}
                onClick={() => handleRunWork(work.id)}
                className={`clip-chamfer-sm flex cursor-pointer items-center justify-center gap-2 border px-2.5 py-2 font-mono text-xs font-bold tracking-[0.06em] uppercase transition-all disabled:cursor-wait ${
                  isCurrent
                    ? 'bg-[#1EF232] border-[#1EF232] text-[#0A0A0A]'
                    : 'bg-[#141410] hover:bg-[#1E1E18]'
                }`}
                style={
                  isCurrent
                    ? undefined
                    : {
                        borderColor: work.color,
                        color: work.color,
                      }
                }
              >
                <img
                  src={assetUrl(work.iconSrc)}
                  alt=""
                  aria-hidden="true"
                  className="h-6 w-6 shrink-0 object-contain"
                />
                <span>{work.label}</span>
              </button>
            )
          })}
        </div>

        {/* UNLOCKED PRICING DOSSIER DRAWER (always unlocks after the ~1s stamp or immediately in Instant View!) */}
        {!isClassified && isUnlocked && phase === 'idle' && (
          <div
            id="containment-unlocked-details"
            className="mt-3 border-2 border-[#1EF232] bg-[#0D100D]/95 p-4 shadow-[0_0_30px_rgba(30,242,50,0.16)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#29362B] pb-2.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.14em] text-[#1EF232] uppercase">
                <CheckCircle2 className="h-4 w-4" />
                <span>DOSSIER UNLOCKED // [{tier.risk}] {tier.title} PRICING</span>
              </div>
              {stampMeta && (
                <span
                  className="inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                  style={{ borderColor: stampMeta.color, color: stampMeta.color }}
                >
                  <img
                    src={assetUrl(stampMeta.iconSrc)}
                    alt=""
                    className="h-3.5 w-3.5 object-contain"
                  />
                  LAST ROLL: {stampMeta.outcome} (+{peCount}/-{neCount})
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-2.5 md:col-span-8">
                <p className="font-mono text-xs text-[#E4E3B0]">{tier.description}</p>
                <div className="border border-[#3E4A3F] bg-[#080A08] divide-y divide-[#222923]">
                  {tier.priceOptions.map((opt) => (
                    <div
                      key={opt.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 font-mono text-xs"
                    >
                      <span className="font-semibold text-[#C8C794] uppercase">{opt.label}</span>
                      <span className="font-bold text-[#F4F39E]">{opt.price}</span>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F130F] px-3 py-1.5 font-mono text-[11px]">
                    <span className="text-[#87865B] uppercase">BACKGROUND</span>
                    <span className="text-[#1EF232]">{tier.background}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2.5 border border-[#2C362D] bg-[#080A08] p-3 md:col-span-4">
                <div className="font-mono text-[11px] leading-relaxed text-[#A9A86D]">
                  <div className="mb-1 inline-flex items-center gap-1 font-bold text-[#F4F39E]">
                    <Sparkles className="h-3.5 w-3.5 text-[#1EF232]" />
                    SPECIMEN NOTES
                  </div>
                  <p>{tier.samplePreviewNote}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click')
                      setViewMode('details')
                    }}
                    className="clip-chamfer-sm inline-flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[#FF7A22] bg-[#FF7A22]/15 px-3 py-2 font-display text-sm font-bold tracking-[0.1em] text-[#FF9E4F] uppercase transition-colors hover:bg-[#FF7A22] hover:text-[#0A0A0A]"
                  >
                    <FileText className="h-4 w-4" />
                    <span>ABNORMALITY DETAILS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click')
                      onClose()
                      onOrderClick('extraction')
                    }}
                    className="clip-chamfer-sm inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#F4F39E] px-3 py-2 font-display text-sm font-bold tracking-[0.1em] text-[#0A0A0A] uppercase transition-colors hover:bg-[#1EF232]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>ORDER ({portfolioData.socials[0].handle})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  )
}
