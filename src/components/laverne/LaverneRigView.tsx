import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  LAVERNE_BROW_FILES,
  LAVERNE_CANVAS_SIZE,
  LAVERNE_EYE_FILES,
  LAVERNE_MOUTH_FILES,
  SOFT_MESH_SPECS,
  solveForwardKinematics,
  type LaverneBrowVariant,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
  type RigPoseMap,
  type SoftMeshSpec,
  type SolvedBone,
} from '../../data/laverneRig'
import { LAVERNE_LAYERS, LOBCORP_ASSETS } from '../../data/portfolioData'
import { assetUrl } from '../../utils/assetUrl'
import {
  DEFAULT_SOFT_MESH_DRIVE,
  type SoftMeshPhysicsDrive,
} from './lavernePoseEngine'
import {
  createVerletMesh,
  renderVerletMeshToCanvas,
  stepVerletMesh,
  syncVerletMeshSpec,
  type VerletMeshState,
} from './verletMesh'

const SOFT_MESH_IDS: SoftMeshSpec['id'][] = ['back_hair', 'front_hair', 'cloak_l', 'cloak_r']
const SOFT_MESH_SET = new Set<LavernePartId>(SOFT_MESH_IDS)

/** Canonical front-page doll size used to derive exact proportional prop offsets */
const REF_DOLL_SIZE = 196

export interface LaverneRigViewProps {
  /** Pixel width & height of the square rig viewport (196 on front page, 420 in Animator) */
  size: number
  /** Resolved 20-part rig definitions (base rig + any rig_overrides) */
  parts: LaverneRigPart[]
  /** Current bone pose offsets */
  pose: RigPoseMap
  /** Optional explicit per-bone z-index overrides (e.g. Talk 1 arm=21, Work arm=14, Dance arm R=22, Suppress weapon=12) */
  zOverrides?: Partial<Record<LavernePartId, number>>
  /** Active eye sprite variant */
  eye: LaverneEyeVariant
  /** Active mouth sprite variant */
  mouth: LaverneMouthVariant
  /** Active brows sprite variant (normal / panic) */
  brows?: LaverneBrowVariant
  /** Mirror horizontally (`facing === 'right'` on front page, `mirrored === true` in Animator) */
  facingRight?: boolean
  /** Optional root container squash-and-stretch (e.g. landing bounce or dance body bounce) */
  bodyScaleX?: number
  bodyScaleY?: number
  /** Show Work notepad (above Arm L) and Work pen (tucked behind Hand R) */
  workPropsVisible?: boolean
  /** Current animation time in seconds (drives work pen scribble oscillation & soft-mesh phase) */
  timeSec?: number
  /** Render live Verlet soft-mesh canvases for hair & cloak (true on BOTH front page and Animator) */
  enableSoftMesh?: boolean
  /** Soft-mesh specs (defaults to SOFT_MESH_SPECS; live-editable in Animator Rig Setup) */
  softMeshSpecs?: Record<SoftMeshSpec['id'], SoftMeshSpec>
  /** Optional live physics drive ref (updated at 60fps by LaverneStage or Animator playback) */
  softMeshDriveRef?: RefObject<SoftMeshPhysicsDrive>
  /** Render live Verlet mesh wireframes onto the soft-mesh canvases (Animator Mesh toggle) */
  showMeshWireframe?: boolean
  selectedMeshId?: SoftMeshSpec['id']
  /** Optional selected bone highlight (Animator Studio only) */
  selectedBoneId?: LavernePartId | null
  /** Optional pre-solved FK map to avoid duplicate calculation */
  fkOverride?: Record<LavernePartId, SolvedBone>
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/**
 * Deterministic intra-group z-index ordering so parts sharing an overridden zIndex
 * (e.g. Arm L = 14 in WORK or 21 in TALK 1, Arm R = 22 in DANCE, weapon = 12 in SUPPRESS)
 * preserve exact sleeve-over-wrist, cloak-over-torso, and Arm R-over-crossbow draw order
 * across BOTH front page & Animator.
 */
function computeLayerZIndex(partId: LavernePartId, baseZ: number): number {
  const z10 = Math.round(baseZ) * 10
  switch (partId) {
    case 'upper_arm_l':
    case 'upper_arm_r':
    case 'torso':
      return z10 + 1
    case 'hand_l':
    case 'hand_r':
    case 'cloak_l':
      return z10 + 2
    case 'lower_arm_l':
    case 'lower_arm_r':
    case 'cloak_r':
      return z10 + 3
    case 'weapon':
      // At baseZ = 12 (Suppress/Attack), weapon = 125:
      // strictly in front of torso (101), cloak (112/123), & Arm L (31/42/53),
      // and strictly behind Head (130), Arm R (171/182/193), & Front Hair (200)!
      return z10 + 5
    default:
      return z10
  }
}

/**
 * Single shared 31-file Laverne Rig Renderer used identically by BOTH:
 * 1. The live public front page (`LaverneStage`)
 * 2. `/admin` -> `7. ANIMATOR` (`AnimatorStageViewport`)
 */
export function LaverneRigView({
  size,
  parts,
  pose,
  zOverrides = {},
  eye,
  mouth,
  brows = 'normal',
  facingRight = true,
  bodyScaleX = 1,
  bodyScaleY = 1,
  workPropsVisible = false,
  timeSec = 0,
  enableSoftMesh = true,
  softMeshSpecs = SOFT_MESH_SPECS,
  softMeshDriveRef,
  showMeshWireframe = false,
  selectedMeshId = 'back_hair',
  selectedBoneId = null,
  fkOverride,
}: LaverneRigViewProps) {
  const displayScale = size / LAVERNE_CANVAS_SIZE
  const propScale = size / REF_DOLL_SIZE
  const canvasPixelSize = Math.min(720, Math.round(size * 2))

  const fk = useMemo(
    () => fkOverride ?? solveForwardKinematics(parts, pose, displayScale),
    [fkOverride, parts, pose, displayScale],
  )

  // Live Verlet soft-mesh canvases, preloaded textures, and simulation states
  const softCanvasRefs = useRef<Partial<Record<SoftMeshSpec['id'], HTMLCanvasElement | null>>>({})
  const softImageRefs = useRef<Partial<Record<SoftMeshSpec['id'], HTMLImageElement>>>({})
  const softMeshesRef = useRef<Record<SoftMeshSpec['id'], VerletMeshState>>({
    back_hair: createVerletMesh(softMeshSpecs.back_hair),
    front_hair: createVerletMesh(softMeshSpecs.front_hair),
    cloak_l: createVerletMesh(softMeshSpecs.cloak_l),
    cloak_r: createVerletMesh(softMeshSpecs.cloak_r),
  })

  const showMeshWireframeRef = useRef(showMeshWireframe)
  const selectedMeshIdRef = useRef(selectedMeshId)
  const fallbackDriveRef = useRef<SoftMeshPhysicsDrive>({ ...DEFAULT_SOFT_MESH_DRIVE })

  useEffect(() => {
    showMeshWireframeRef.current = showMeshWireframe
  }, [showMeshWireframe])

  useEffect(() => {
    selectedMeshIdRef.current = selectedMeshId
  }, [selectedMeshId])

  useEffect(() => {
    for (const id of SOFT_MESH_IDS) {
      softMeshesRef.current[id] = syncVerletMeshSpec(softMeshesRef.current[id], softMeshSpecs[id])
    }
  }, [softMeshSpecs])

  // Preload all 26 Laverne PNG layers & bind the 4 soft-mesh textures directly
  useEffect(() => {
    const imgs: HTMLImageElement[] = []
    for (const filename of LAVERNE_LAYERS) {
      const img = new Image()
      img.src = assetUrl(`/assets/laverne/${filename}`)
      imgs.push(img)

      if (filename === '02_back_hair.png') softImageRefs.current.back_hair = img
      else if (filename === '20_front_hair.png') softImageRefs.current.front_hair = img
      else if (filename === '11_cloak_l.png') softImageRefs.current.cloak_l = img
      else if (filename === '12_cloak_r.png') softImageRefs.current.cloak_r = img
    }
    return () => {
      imgs.length = 0
    }
  }, [])

  // Step & render Spine 2D Verlet soft-meshes at 60fps identically on front page & Animator
  useEffect(() => {
    if (!enableSoftMesh) return
    let rafId = 0
    let lastTs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      const tSec = now / 1000
      const drive = softMeshDriveRef?.current ?? fallbackDriveRef.current

      const facingSign = drive.facing === 'right' ? -1 : 1
      const walkTrail = drive.state === 'WALK' ? 18 : 0
      const recoilWhip = drive.recoilAmount * 20
      const danceBeat = Math.sin((tSec / 0.46875) * Math.PI)
      const danceBounceX = drive.state === 'DANCE' ? danceBeat * 14 : 0
      const inertiaX =
        clamp(-drive.vxSmooth * 0.22 * facingSign, -48, 48) +
        walkTrail +
        recoilWhip +
        danceBounceX +
        drive.pendulumDeg * 0.95 +
        drive.windGustX * facingSign
      const inertiaY = clamp(drive.rawVy * 0.08, -24, 24)
      const impulseX = drive.flipImpulse * facingSign
      const turbulence =
        drive.state === 'DRAG'
          ? 1.7
          : drive.state === 'DANCE'
            ? 1.6
            : drive.state === 'WALK'
              ? 1.2
              : Math.abs(drive.windGustX) > 6
                ? 1.8
                : 0.6

      const drawWireframes = showMeshWireframeRef.current
      const activeMeshId = selectedMeshIdRef.current

      for (const partId of SOFT_MESH_IDS) {
        const mesh = softMeshesRef.current[partId]
        const isCloakL = partId === 'cloak_l'
        const isCloakR = partId === 'cloak_r'
        const isFrontHair = partId === 'front_hair'
        const breezeSign = isCloakL ? -1 : 1
        let outwardFlareX = 0
        if (isCloakL) {
          outwardFlareX = -(
            drive.dropFactor * 20 +
            (drive.state === 'IDLE' ? 4 : drive.state === 'DANCE' ? 7 : 0)
          )
        } else if (isCloakR) {
          outwardFlareX =
            drive.dropFactor * 20 +
            (drive.state === 'IDLE' ? 4 : drive.state === 'DANCE' ? 7 : 0)
        }
        const dropLiftY = isFrontHair
          ? -drive.dropFactor * 3
          : isCloakL || isCloakR
            ? -drive.dropFactor * 14
            : -drive.dropFactor * 42

        stepVerletMesh(mesh, dt, {
          inertiaX: isFrontHair
            ? clamp(inertiaX, -6, 6)
            : isCloakL || isCloakR
              ? clamp(inertiaX, -20, 20)
              : inertiaX,
          inertiaY: isFrontHair ? clamp(inertiaY, -3, 3) : inertiaY,
          impulseX: isFrontHair
            ? clamp(impulseX, -2, 2)
            : isCloakL || isCloakR
              ? clamp(impulseX, -8, 8)
              : impulseX,
          timeSec: tSec,
          turbulence: isFrontHair ? Math.min(0.6, turbulence) : turbulence,
          breezeSign,
          outwardFlareX,
          dropLiftY,
        })

        const canvas = softCanvasRefs.current[partId]
        const img = softImageRefs.current[partId]
        if (canvas && img) {
          renderVerletMeshToCanvas(
            canvas,
            mesh,
            img,
            drawWireframes,
            drawWireframes && partId === activeMeshId,
          )
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [enableSoftMesh, softMeshDriveRef])

  // Compute exact z-index for Work Notepad (above Arm L) & Work Pen (tucked behind Hand R)
  const getPartBaseZ = (id: LavernePartId): number => {
    const ov = zOverrides[id]
    if (typeof ov === 'number') return ov
    return parts.find((p) => p.id === id)?.zIndex ?? 10
  }

  const workNoteZ =
    Math.max(
      computeLayerZIndex('upper_arm_l', getPartBaseZ('upper_arm_l')),
      computeLayerZIndex('hand_l', getPartBaseZ('hand_l')),
      computeLayerZIndex('lower_arm_l', getPartBaseZ('lower_arm_l')),
    ) + 2

  const workPenZ = computeLayerZIndex('hand_r', getPartBaseZ('hand_r')) - 1

  return (
    <div
      data-laverne-rig-view="true"
      data-work-props={workPropsVisible ? 'true' : 'false'}
      data-eye-variant={eye}
      data-mouth-variant={mouth}
      data-brows-variant={brows}
      className="pointer-events-none relative h-full w-full origin-bottom"
      style={{
        transform: `scaleX(${(facingRight ? -1 : 1) * bodyScaleX}) scaleY(${bodyScaleY})`,
      }}
    >
      {/* 20 Rig Parts rendered with identical FK world matrices, z-index sub-ordering, and soft meshes */}
      {parts.map((part) => {
        const world = fk[part.id]
        if (!world) return null

        const baseZ = zOverrides[part.id] ?? part.zIndex
        const effectiveZ = computeLayerZIndex(part.id, baseZ)
        const isSelected = selectedBoneId === part.id

        if (enableSoftMesh && SOFT_MESH_SET.has(part.id)) {
          const softId = part.id as SoftMeshSpec['id']
          return (
            <canvas
              key={part.id}
              ref={(el) => {
                softCanvasRefs.current[softId] = el
              }}
              width={canvasPixelSize}
              height={canvasPixelSize}
              data-rig-part={part.id}
              data-studio-bone={part.id}
              data-soft-mesh="true"
              className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
              style={{
                zIndex: effectiveZ,
                transformOrigin: '0 0',
                transform: world.matrixCss,
                filter: isSelected
                  ? 'drop-shadow(0 0 6px rgba(244, 243, 158, 0.9))'
                  : undefined,
              }}
            />
          )
        }

        let filename = part.filename
        if (part.id === 'brows') {
          filename = LAVERNE_BROW_FILES[brows]
        } else if (part.id === 'eyes') {
          filename = LAVERNE_EYE_FILES[eye]
        } else if (part.id === 'mouth') {
          filename = LAVERNE_MOUTH_FILES[mouth]
        }

        return (
          <img
            key={part.id}
            src={assetUrl(`/assets/laverne/${filename}`)}
            alt=""
            draggable={false}
            data-rig-part={part.id}
            data-studio-bone={part.id}
            className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain will-change-transform"
            style={{
              zIndex: effectiveZ,
              transformOrigin: '0 0',
              transform: world.matrixCss,
              filter: isSelected
                ? 'drop-shadow(0 0 6px rgba(244, 243, 158, 0.9))'
                : undefined,
            }}
          />
        )
      })}

      {/* WORK PROP 1: Clipboard / File Note rendered ABOVE Arm L, synced identically to Hand L bone */}
      {workPropsVisible && fk.hand_l && (
        <div
          data-work-prop-bone="hand_l"
          className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
          style={{
            zIndex: workNoteZ,
            transformOrigin: '0 0',
            transform: fk.hand_l.matrixCss,
          }}
        >
          <img
            id="laverne-work-note-prop"
            data-work-note-prop="true"
            src={assetUrl(LOBCORP_ASSETS.ui.workNote)}
            alt="Employee Work Clipboard"
            draggable={false}
            className="pointer-events-none absolute object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]"
            style={{
              left: `${(38 * propScale).toFixed(2)}px`,
              top: `${(96 * propScale).toFixed(2)}px`,
              width: `${(56 * propScale).toFixed(2)}px`,
              height: `${(48 * propScale).toFixed(2)}px`,
              transform: 'rotate(-16deg)',
            }}
          />
        </div>
      )}

      {/* WORK PROP 2: Work Pen tucked BEHIND Hand R, synced identically to Hand R bone */}
      {workPropsVisible && fk.hand_r && (
        <div
          data-work-prop-bone="hand_r"
          className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
          style={{
            zIndex: workPenZ,
            transformOrigin: '0 0',
            transform: fk.hand_r.matrixCss,
          }}
        >
          <img
            id="laverne-work-pen-prop"
            data-work-pen-prop="true"
            src={assetUrl(LOBCORP_ASSETS.ui.workPen)}
            alt="Employee Work Pen"
            draggable={false}
            className="pointer-events-none absolute object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]"
            style={{
              left: `${(96 * propScale).toFixed(2)}px`,
              top: `${(126 * propScale).toFixed(2)}px`,
              width: `${(28 * propScale).toFixed(2)}px`,
              height: `${(22 * propScale).toFixed(2)}px`,
              transform: `translate(${(Math.sin(timeSec * 15.5) * 3 * propScale).toFixed(2)}px, ${(Math.cos(timeSec * 15.5) * 2 * propScale).toFixed(2)}px) rotate(${(-6 + Math.sin(timeSec * 15.5) * 10).toFixed(2)}deg)`,
            }}
          />
        </div>
      )}
    </div>
  )
}
