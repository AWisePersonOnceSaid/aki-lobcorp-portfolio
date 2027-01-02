import {
  DEFAULT_LAVERNE_RIG,
  type BonePoseOffset,
  type LaverneBrowVariant,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
  type LaverneState,
  type LaverneTalkVariant,
  type RigPoseMap,
  type WeaponCombatPhase,
} from '../../data/laverneRig'

export type FrontPageClipName =
  | 'idle'
  | 'walk'
  | 'dance'
  | 'talk1'
  | 'talk2'
  | 'work'
  | 'suppress'
  | 'panic_idle'
  | 'panic_walk'
  | 'panic_run'
  | 'death'

export type CrossbowMode = 'back' | 'aiming_horizontal'

export interface FrontPagePoseFrame {
  parts: LaverneRigPart[]
  pose: RigPoseMap
  zOverrides: Partial<Record<LavernePartId, number>>
  brows: LaverneBrowVariant
  eye: LaverneEyeVariant
  mouth: LaverneMouthVariant
  workPropsVisible: boolean
  crossbowMode: CrossbowMode
  bodyScaleX: number
  bodyScaleY: number
  timeSec: number
}

export interface SoftMeshPhysicsDrive {
  vxSmooth: number
  rawVy: number
  pendulumDeg: number
  flipImpulse: number
  windGustX: number
  dropFactor: number
  recoilAmount: number
  facing: 'left' | 'right'
  state: LaverneState
}

export const DEFAULT_SOFT_MESH_DRIVE: SoftMeshPhysicsDrive = {
  vxSmooth: 0,
  rawVy: 0,
  pendulumDeg: 0,
  flipImpulse: 0,
  windGustX: 0,
  dropFactor: 0,
  recoilAmount: 0,
  facing: 'right',
  state: 'IDLE',
}

export interface PoseInput {
  state: LaverneState
  timeSec: number
  /** Current velocity-driven pendulum tilt in degrees (active during DRAG & momentum settle) */
  pendulumDeg: number
  /** Angular velocity of the pendulum for secondary dangle */
  pendulumVel: number
  /** Crossbow holster/draw/aim/holster combat stage */
  weaponPhase: WeaponCombatPhase
  /** 0..1 progress of drawing (0=holstered, 1=aiming) or holstering (1->0) */
  weaponDrawT: number
  /** 0..1 firing recoil kickback that decays rapidly after firing a bolt */
  recoilAmount: number
  /** Normalized 0..1 downward fall speed factor */
  dropFactor?: number
  /** Randomized talking pose variation: 1 = Thinking Pose (with battle eyes), 2 = Subtle Talk Gesture */
  talkVariant?: LaverneTalkVariant
  /** Elapsed ms inside the current state (used for one-shot collapse animations like DEATH) */
  stateElapsedMs?: number
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpPose(a: RigPoseMap, b: RigPoseMap, t: number): RigPoseMap {
  const out: RigPoseMap = {}
  const keys = new Set<LavernePartId>([
    ...(Object.keys(a) as LavernePartId[]),
    ...(Object.keys(b) as LavernePartId[]),
  ])
  for (const k of keys) {
    const pa: BonePoseOffset = a[k] ?? {}
    const pb: BonePoseOffset = b[k] ?? {}
    out[k] = {
      tx: lerp(pa.tx ?? 0, pb.tx ?? 0, t),
      ty: lerp(pa.ty ?? 0, pb.ty ?? 0, t),
      rot: lerp(pa.rot ?? 0, pb.rot ?? 0, t),
      scaleX: lerp(pa.scaleX ?? 1, pb.scaleX ?? 1, t),
      scaleY: lerp(pa.scaleY ?? 1, pb.scaleY ?? 1, t),
      pivotX: pb.pivotX ?? pa.pivotX,
      pivotY: pb.pivotY ?? pa.pivotY,
    }
  }
  return out
}

const DANCE_CYCLE_SEC = 0.78 // ~154 BPM (~0.39s per half-beat — snappy BongBong GIF speed!)

/**
 * Exact BongBong Dance POSE 1 (Right Lean / Cheek-Fist — rendered with facing='right' / scaleX(-1)):
 * Under scaleX(-1):
 *   - 17_upper_arm_r -> 19_lower_arm_r -> 18_hand_r = ARMBAND ARM (Viewer's LEFT)
 *   - 03_upper_arm_l -> 05_lower_arm_l -> 04_hand_l = NO-BAND ARM (Viewer's RIGHT)
 *   - 07_upper_leg_r -> 09_lower_leg_r = VIEWER'S-LEFT LEG
 *   - 06_upper_leg_l -> 08_lower_leg_l = VIEWER'S-RIGHT LEG
 *   - Torso pivots at TOP neck (pivotY=254): raw rot > 0 swings hips to Viewer's RIGHT!
 *   - Head compensates local rot so Head & Torso BOTH lean RIGHT cleanly.
 */
const BONGBONG_POSE_1: RigPoseMap = {
  torso: { pivotX: 259, pivotY: 254, tx: -8, ty: -4, rot: 12 }, // hips lean RIGHT matching BongBong green Right arrow
  weapon: { tx: 0, ty: 0, rot: 0 },
  cloak_l: { tx: 0, ty: 0, rot: 0 },
  cloak_r: { tx: 0, ty: 0, rot: 0 },
  head: { tx: 0, ty: 0, rot: -25, scaleX: 1.03, scaleY: 0.96 }, // net -13° raw = +13° CW tilt to Viewer's RIGHT
  back_hair: { rot: -6 },
  front_hair: { rot: 0 },
  // ARMBAND ARM (17 -> 19 -> 18, Viewer's LEFT): 100% connected elbow, fist physically overlapping left cheek above hair!
  upper_arm_r: { tx: 8, ty: -8, rot: -110 },
  lower_arm_r: { pivotX: 303, pivotY: 332, tx: -6, ty: -14, rot: -104 },
  hand_r: { rot: -14 },
  // NO-BAND ARM (03 -> 05 -> 04, Viewer's RIGHT): extends cleanly down-right away from torso
  upper_arm_l: { tx: -4, ty: 0, rot: 22 },
  lower_arm_l: { rot: 6 },
  hand_l: { rot: 4 },
  // VIEWER'S-RIGHT LEG (06 -> 08): stands straight down vertically (cancels torso +12°)
  upper_leg_l: { pivotX: 228, pivotY: 404, rot: -12 },
  lower_leg_l: { pivotX: 231, pivotY: 437, rot: 0 },
  // VIEWER'S-LEFT LEG (07 -> 09): thigh angled slightly right/down, shin kicks cleanly outward to bottom-left (zero crossing!)
  upper_leg_r: { pivotX: 280, pivotY: 400, rot: -4 },
  lower_leg_r: { pivotX: 286, pivotY: 435, rot: -54 },
}

/**
 * Exact BongBong Dance POSE 2 (Left Lean / Wide-Arm — rendered with facing='right' / scaleX(-1)):
 * - Head & Torso lean LEFT (matching BongBong green Left arrow).
 * - ARMBAND ARM extends STRAIGHT out down-left (zero elbow bend).
 * - NO-BAND ARM pushes clearly outward-right away from torso with forearm angled up-right.
 * - Legs spread into BongBong's wide A-frame stance with both shins planted straight vertically.
 */
const BONGBONG_POSE_2: RigPoseMap = {
  torso: { pivotX: 259, pivotY: 254, tx: 8, ty: -4, rot: -12 }, // hips lean LEFT matching BongBong green Left arrow
  weapon: { tx: 0, ty: 0, rot: 0 },
  cloak_l: { tx: 0, ty: 0, rot: 0 },
  cloak_r: { tx: 0, ty: 0, rot: 0 },
  head: { tx: 0, ty: 0, rot: 25, scaleX: 0.96, scaleY: 1.04 }, // net +13° raw = -13° CCW tilt to Viewer's LEFT
  back_hair: { rot: 6 },
  front_hair: { rot: 0 },
  // ARMBAND ARM (17 -> 19 -> 18, Viewer's LEFT): straight arm down-left (straight elbow!)
  upper_arm_r: { tx: 0, ty: 0, rot: -30 },
  lower_arm_r: { pivotX: 303, pivotY: 332, tx: 0, ty: 0, rot: 2 },
  hand_r: { rot: 0 },
  // NO-BAND ARM (03 -> 05 -> 04, Viewer's RIGHT): pushed further outward right away from torso, forearm up-right!
  upper_arm_l: { tx: -14, ty: 2, rot: 38 },
  lower_arm_l: { rot: 72 },
  hand_l: { rot: 12 },
  // VIEWER'S-LEFT LEG (07 -> 09): wide A-frame thigh out-left, shin planted straight down vertically
  upper_leg_r: { pivotX: 280, pivotY: 400, rot: -24 },
  lower_leg_r: { pivotX: 286, pivotY: 435, rot: 36 },
  // VIEWER'S-RIGHT LEG (06 -> 08): wide A-frame thigh out-right, shin planted straight down vertically
  upper_leg_l: { pivotX: 228, pivotY: 404, rot: 46 },
  lower_leg_l: { pivotX: 231, pivotY: 437, rot: -34 },
}

/**
 * Pure procedural 2D bone pose generator for Agent Laverne's 20-part FK rig.
 *
 * NOTE: `cloak_l` and `cloak_r` keep zero rigid bone offset (`tx:0, ty:0, rot:0`)
 * because they render strictly inside the Torso bone's local transform container
 * with their top collar pinned (`stiffness = 1.0`), so they NEVER detach during
 * walk, dance, attack, or drag while their lower hem ripples organically.
 */
export function computeLavernePose(input: PoseInput): RigPoseMap {
  const {
    state,
    timeSec: t,
    pendulumDeg,
    pendulumVel,
    weaponPhase,
    weaponDrawT,
    recoilAmount,
    dropFactor = 0,
    talkVariant = 1,
    stateElapsedMs = 0,
  } = input

  if (state === 'DEATH') {
    // 2 clear stages (3 crisp beats) matching IMG_1174 ("Panic Death 2") -> floor collapse:
    // - 0.00s–0.45s (Drop to Knees): legs fold sharply underneath her, body drops onto knees, arms fall limp, head pitches down
    // - 0.45s–0.70s (Brief Kneel Pause): hold kneeling pose for 0.25s with subtle forward sway so kneeling reads clearly
    // - 0.70s–1.15s (Collapse to Floor): tip body smoothly ~84° down onto the floor with tiny landing settle bounce, stay down
    const kneelT = smoothstep(Math.min(1, stateElapsedMs / 450))
    const swayT =
      stateElapsedMs >= 450 && stateElapsedMs < 700
        ? Math.sin(((stateElapsedMs - 450) / 250) * Math.PI)
        : 0
    const collapseT = smoothstep(Math.max(0, Math.min(1, (stateElapsedMs - 700) / 450)))
    const floorBounce =
      stateElapsedMs > 1110 && stateElapsedMs < 1260
        ? Math.sin(((stateElapsedMs - 1110) / 150) * Math.PI) * -5.5
        : 0

    // Stage 1 kneel -> Stage 2 subtle sway -> Stage 3 tip ~84° onto floor
    const torsoRot = lerp(0, -18, kneelT) - swayT * 5 + lerp(0, -66, collapseT)
    const torsoTy = lerp(0, 64, kneelT) + swayT * 3 + lerp(0, 60, collapseT) + floorBounce
    const torsoTx = lerp(0, -6, kneelT) + lerp(0, -20, collapseT)

    return {
      torso: { tx: torsoTx, ty: torsoTy, rot: torsoRot },
      weapon: { tx: 0, ty: 0, rot: lerp(0, 6, kneelT) + lerp(0, 14, collapseT) },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: lerp(0, 6, kneelT) + lerp(0, 6, collapseT),
        rot: lerp(0, -16, kneelT) - swayT * 4 + lerp(0, -6, collapseT),
      },
      back_hair: { rot: lerp(0, 8, kneelT) + lerp(0, 12, collapseT) },
      front_hair: { rot: 0 },
      // Arms fall limp during kneel, then drape flat onto the floor on collapse
      upper_arm_l: { rot: lerp(0, 26, kneelT) + lerp(0, 28, collapseT) },
      lower_arm_l: { rot: lerp(0, 10, kneelT) + lerp(0, 12, collapseT) },
      hand_l: { rot: lerp(0, 8, kneelT) + lerp(0, 8, collapseT) },
      upper_arm_r: { rot: lerp(0, 24, kneelT) + lerp(0, 22, collapseT) },
      lower_arm_r: { rot: lerp(0, 12, kneelT) + lerp(0, 14, collapseT) },
      hand_r: { rot: lerp(0, 8, kneelT) + lerp(0, 8, collapseT) },
      // Legs fold sharply underneath her during 0..0.45s and remain folded on the ground
      upper_leg_l: { rot: lerp(0, 58, kneelT) - lerp(0, 10, collapseT) },
      lower_leg_l: { rot: lerp(0, -108, kneelT) + lerp(0, 12, collapseT) },
      upper_leg_r: { rot: lerp(0, 48, kneelT) - lerp(0, 8, collapseT) },
      lower_leg_r: { rot: lerp(0, -100, kneelT) + lerp(0, 10, collapseT) },
    }
  }

  if (state === 'PANIC_IDLE') {
    // Head tilted downward with subtle shiver + toned-down tight nervous hand tremble (~58% calmer arms/hands)
    const micro = Math.sin(t * 54)
    const micro2 = Math.cos(t * 43)
    const shiver = Math.sin(t * 26)

    return {
      torso: {
        tx: micro * 1.8,
        ty: 10 + Math.abs(shiver) * 2.0,
        rot: -7 + micro2 * 1.8,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        tx: -micro * 2.6,
        ty: 8 + micro2 * 1.6,
        rot: -16 + micro * 3.8,
      },
      back_hair: { rot: 4 + micro2 * 2.4 },
      front_hair: { rot: 0 },
      // Tight, nervous tremble on curled arms/hands (reduced ~58% from previous amplitude)
      upper_arm_l: { tx: micro * 0.8, ty: 2, rot: 30 + micro * 2.6 },
      lower_arm_l: { rot: 44 + micro2 * 3.2 },
      hand_l: { rot: 14 + micro * 3.6 },
      upper_arm_r: { tx: -micro * 0.8, ty: 2, rot: 34 + micro2 * 2.6 },
      lower_arm_r: { rot: 42 + micro * 3.2 },
      hand_r: { rot: 12 + micro2 * 3.6 },
      upper_leg_l: { rot: -4 + shiver * 1.4 },
      lower_leg_l: { rot: 8 - shiver * 1.4 },
      upper_leg_r: { rot: 5 - shiver * 1.4 },
      lower_leg_r: { rot: 8 + shiver * 1.4 },
    }
  }

  if (state === 'PANIC_WALK') {
    // Match Bongbong Panic Walk (IMG_1173 right): hunched forward, head drooping down,
    // arms hanging weakly in front of knees/lap, slow exhausted shuffle!
    const freq = 4.2
    const phase = t * freq
    const s = Math.sin(phase)
    const c = Math.cos(phase)
    const tremble = Math.sin(t * 36) * 1.4
    const heavyBob = Math.abs(s) * 6

    return {
      torso: {
        tx: -4,
        ty: 18 + heavyBob,
        rot: -16 + c * 2.2,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        tx: tremble,
        ty: 7 + heavyBob * 0.4,
        rot: -14 + Math.sin(phase - 0.5) * 3.5 + tremble * 1.2,
      },
      back_hair: { rot: 10 + Math.sin(phase - 0.8) * 3 },
      front_hair: { rot: 0 },
      // Weak drooping arms dangling forward in front of her knees/lap
      upper_arm_l: { rot: 26 - s * 8 },
      lower_arm_l: { rot: 14 + Math.max(0, -s) * 8 },
      hand_l: { rot: 8 + tremble },
      upper_arm_r: { rot: 30 + s * 8 },
      lower_arm_r: { rot: 18 + Math.max(0, s) * 8 },
      hand_r: { rot: 10 - tremble },
      // Slow hunched shuffle stride with bent knees
      upper_leg_l: { rot: 14 + s * 18 },
      lower_leg_l: { rot: -18 - Math.max(0, -c) * 18 },
      upper_leg_r: { rot: 14 - s * 18 },
      lower_leg_r: { rot: -18 - Math.max(0, c) * 18 },
    }
  }

  if (state === 'PANIC_RUN') {
    // Match Bongbong Panic Run (IMG_1173 left): leaning forward, BOTH arms thrown UP clutching
    // the sides of her head/ears, legs pumping rapidly in frantic sprint!
    const freq = 15.5
    const phase = t * freq
    const s = Math.sin(phase)
    const c = Math.cos(phase)
    const shiver = Math.sin(t * 48)
    const sprintBounce = -Math.abs(s) * 15

    return {
      torso: {
        tx: -4,
        ty: 4 + sprintBounce,
        rot: -14 + c * 4.5,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        tx: shiver * 2.2,
        ty: -Math.abs(s) * 3,
        rot: -6 + s * 5 + shiver * 3.5,
      },
      back_hair: { rot: 18 + Math.sin(phase - 0.7) * 8 },
      front_hair: { rot: 0 },
      // BOTH arms thrown UP framing & clutching the sides of her head/ears!
      upper_arm_l: { tx: 4, ty: -10, rot: 132 + shiver * 5 },
      lower_arm_l: { rot: 22 + c * 7 },
      hand_l: { rot: 10 + shiver * 6 },
      upper_arm_r: { tx: -4, ty: -10, rot: -134 + shiver * 5 },
      lower_arm_r: { rot: -24 - c * 7 },
      hand_r: { rot: -10 - shiver * 6 },
      // Rapid high-knee frantic sprinting legs
      upper_leg_l: { rot: 8 + s * 42 },
      lower_leg_l: { rot: -22 - Math.max(0, -c) * 44 },
      upper_leg_r: { rot: 8 - s * 42 },
      lower_leg_r: { rot: -22 - Math.max(0, c) * 44 },
    }
  }

  if (state === 'DRAG') {
    const swing = Math.max(-34, Math.min(34, pendulumDeg))
    const lag = Math.max(-38, Math.min(38, pendulumDeg * 1.25 - pendulumVel * 0.04))
    const flail = Math.sin(t * 13.5)

    return {
      torso: { ty: Math.sin(t * 5.8) * 3, rot: swing * 0.68 },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: { rot: -swing * 0.25 + Math.sin(t * 8.5) * 3 },
      back_hair: { rot: lag * 0.26 },
      front_hair: { rot: 0 },
      upper_arm_l: { rot: 34 + lag * 0.5 + flail * 10 },
      lower_arm_l: { rot: 16 + flail * 12 },
      hand_l: { rot: flail * 7 },
      upper_arm_r: { rot: -36 + lag * 0.5 - flail * 10 },
      lower_arm_r: { rot: -18 - flail * 12 },
      hand_r: { rot: -flail * 7 },
      upper_leg_l: { rot: lag * 0.68 + flail * 14 },
      lower_leg_l: { rot: 14 + Math.abs(flail) * 14 },
      upper_leg_r: { rot: lag * 0.68 - flail * 14 },
      lower_leg_r: { rot: 14 + Math.abs(Math.cos(t * 13.5)) * 14 },
    }
  }

  if (state === 'DANCE') {
    // Smooth, bouncy continuous 128 BPM oscillation between Pose 1 & Pose 2 (ZERO stops!)
    // Elastic harmonic blend adds lively follow-through bounce without halting at peaks.
    const omega = (t / DANCE_CYCLE_SEC) * Math.PI * 2
    const rawWave = 0.5 - 0.5 * Math.cos(omega)
    const elasticBlend = rawWave - Math.sin(omega * 2) * 0.045
    const blended = lerpPose(BONGBONG_POSE_1, BONGBONG_POSE_2, elasticBlend)

    // Rhythmic double-time body bounce (-14 rig px every half-beat) + face squash-and-stretch (0.94..1.04)
    const doubleBeatBounce = -Math.abs(Math.sin(omega)) * 14
    const faceBeatWave = Math.sin(omega * 2 - 0.35) // -1..+1 twice per cycle
    const faceScaleY = 0.99 + faceBeatWave * 0.05 // 0.94 .. 1.04
    const faceScaleX = 1.0 / Math.sqrt(faceScaleY)

    if (blended.torso) {
      blended.torso = {
        ...blended.torso,
        ty: (blended.torso.ty ?? 0) + doubleBeatBounce,
      }
    }
    if (blended.head) {
      blended.head = {
        ...blended.head,
        ty: (blended.head.ty ?? 0) + doubleBeatBounce * 0.25,
        scaleX: faceScaleX,
        scaleY: faceScaleY,
      }
    }
    return blended
  }

  if (state === 'WALK') {
    const freq = 7.4
    const phase = t * freq
    const s = Math.sin(phase)
    const c = Math.cos(phase)
    const hop = -Math.abs(s) * 11

    return {
      torso: { ty: hop, rot: -3.5 + c * 2.2 },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: -Math.abs(s) * 3.2 + Math.sin(phase * 2 - 0.5) * 1.6,
        rot: s * 4.4,
      },
      back_hair: { rot: 4 + Math.sin(phase - 0.8) * 4.5 },
      front_hair: { rot: 0 },
      upper_arm_l: { rot: -s * 23 },
      lower_arm_l: { rot: -10 + Math.max(0, -s) * 15 },
      hand_l: { rot: -s * 6 },
      upper_arm_r: { rot: s * 23 },
      lower_arm_r: { rot: -12 - Math.max(0, s) * 15 },
      hand_r: { rot: s * 6 },
      upper_leg_l: { rot: s * 24 },
      lower_leg_l: { rot: Math.max(0, -c) * 20 },
      upper_leg_r: { rot: -s * 24 },
      lower_leg_r: { rot: Math.max(0, c) * 20 },
    }
  }

  if (state === 'WORK') {
    const scribble = Math.sin(t * 15.5)
    const lineSweep = Math.sin(t * 3.8)
    const nod = Math.sin(t * 4.6)

    return {
      torso: { ty: Math.sin(t * 2.8) * 2.4, rot: -4 + nod * 1.8 },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: { ty: 3 + nod * 2.6, rot: -5.5 + nod * 5.2 },
      back_hair: { rot: -nod * 3.5 + Math.sin(t * 2.4) * 2.5 },
      front_hair: { rot: 0 },
      upper_arm_l: { rot: 36 + Math.sin(t * 2.8) * 2.5 },
      lower_arm_l: { rot: 22 },
      hand_l: { rot: -8 },
      upper_arm_r: { rot: 54 + lineSweep * 5 + scribble * 4.5 },
      lower_arm_r: { rot: 34 + scribble * 9.5 },
      hand_r: { rot: -12 + scribble * 12 },
      upper_leg_l: { rot: 2 },
      lower_leg_l: { rot: -2 },
      upper_leg_r: { rot: -2 },
      lower_leg_r: { rot: 2 },
    }
  }

  if (state === 'ATTACK' || weaponPhase !== 'holstered') {
    const drawEase = smoothstep(weaponDrawT)
    const recoil = Math.max(0, Math.min(1, recoilAmount))
    const breath = Math.sin(t * 3.4)

    const isDrawnForward = weaponDrawT >= 0.45
    let weaponPose: RigPoseMap['weapon']
    if (!isDrawnForward) {
      const lift = weaponDrawT / 0.45
      weaponPose = {
        tx: lift * 20,
        ty: -lift * 46,
        rot: -lift * 30,
        flipX: false,
      }
    } else {
      const settle = smoothstep((weaponDrawT - 0.45) / 0.55)
      weaponPose = {
        tx: -66 * settle + recoil * 22,
        ty: -12 * settle - recoil * 6 + breath * 2.2,
        rot: 32 * settle + (1 - settle) * 54 + recoil * 8.5,
        flipX: true,
      }
    }

    return {
      torso: {
        tx: recoil * 7,
        ty: breath * 2.2 + recoil * 2.5,
        rot: -4.5 * drawEase + recoil * 4,
      },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: breath * 1.2,
        rot: 4 * drawEase - recoil * 2.5,
      },
      back_hair: { rot: 4 * drawEase + recoil * 7 },
      front_hair: { rot: 0 },
      upper_arm_r: { rot: (72 - recoil * 12) * drawEase },
      lower_arm_r: { rot: (28 - recoil * 6) * drawEase },
      hand_r: { rot: (-16 + recoil * 5) * drawEase },
      upper_arm_l: { rot: (46 - recoil * 8) * drawEase },
      lower_arm_l: { rot: (20 - recoil * 4) * drawEase },
      hand_l: { rot: 8 * drawEase },
      weapon: weaponPose,
      upper_leg_l: { rot: -10 * drawEase },
      lower_leg_l: { rot: 10 * drawEase },
      upper_leg_r: { rot: 12 * drawEase },
      lower_leg_r: { rot: -6 * drawEase },
    }
  }

  if (state === 'TALK') {
    if (talkVariant === 1) {
      // TALKING 1 — THINKING POSE (paired with `15_eyes_battle.png` in LaverneStage)
      const breath = Math.sin(t * 2.4)
      const ponder = Math.sin(t * 1.85)
      const fingerTap = Math.sin(t * 4.4)

      return {
        torso: {
          ty: breath * 2.2,
          rot: -1.8 + ponder * 1.4,
        },
        weapon: { tx: 0, ty: 0, rot: 0 },
        cloak_l: { tx: 0, ty: 0, rot: 0 },
        cloak_r: { tx: 0, ty: 0, rot: 0 },
        head: {
          ty: 1.5 + breath * 1.6,
          rot: -5.5 + ponder * 3.2,
        },
        back_hair: { rot: -ponder * 2.4 },
        front_hair: { rot: 0 },
        upper_arm_l: { rot: 70 + breath * 2.5 },
        lower_arm_l: { rot: 54 + fingerTap * 2.5 },
        hand_l: { rot: 16 + fingerTap * 4.5 },
        upper_arm_r: { rot: -5 + breath * 2.2 },
        lower_arm_r: { rot: -10 + Math.cos(t * 2.4) * 2.5 },
        hand_r: { rot: -4 },
      }
    }

    // TALKING 2 — Classic Talking Pose with subtle, reduced hand-wave amplitude
    const breath = Math.sin(t * 2.6)
    const gesture = Math.sin(t * 3.6)
    const wristBeat = Math.sin(t * 5.0)
    const headAccent = Math.sin(t * 2.6)

    return {
      torso: {
        ty: breath * 2.4,
        rot: -1.8 + Math.sin(t * 1.8) * 1.8,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: Math.sin(t * 3.6 - 0.4) * 1.8,
        rot: headAccent * 4.6,
      },
      back_hair: { rot: -headAccent * 2.8 },
      front_hair: { rot: 0 },
      // Subtle reduced talking hand gesture (not overly wavy!)
      upper_arm_r: { rot: 46 + gesture * 5.5 },
      lower_arm_r: { rot: 22 + Math.cos(t * 3.6) * 5.5 },
      hand_r: { rot: -10 + wristBeat * 4.5 },
      upper_arm_l: { rot: 8 + Math.sin(t * 2.2 + 0.8) * 3 },
      lower_arm_l: { rot: 12 + Math.cos(t * 2.2) * 3.5 },
      hand_l: { rot: Math.sin(t * 2.2) * 2.5 },
    }
  }

  // IDLE (and drop settle)
  const breath = Math.sin(t * 2.2)
  const sway = Math.sin(t * 1.45)
  return {
    torso: { ty: breath * 3.8, rot: sway * 1.2 },
    weapon: { tx: 0, ty: 0, rot: 0 },
    cloak_l: { tx: 0, ty: 0, rot: 0 },
    cloak_r: { tx: 0, ty: 0, rot: 0 },
    head: { ty: Math.sin(t * 2.2 - 0.35) * 1.6, rot: Math.sin(t * 1.15) * 2.2 },
    back_hair: { rot: Math.sin(t * 1.6 - 0.7) * 4.2 },
    front_hair: { rot: 0 },
    upper_arm_l: { rot: 2.2 + breath * 2.5 + dropFactor * 26 },
    lower_arm_l: { rot: Math.sin(t * 2.2 - 0.5) * 2.2 },
    upper_arm_r: { rot: -2.2 - breath * 2.5 - dropFactor * 26 },
    lower_arm_r: { rot: -Math.sin(t * 2.2 - 0.5) * 2.2 },
  }
}

/** Canonical front-page loop durations in milliseconds (matching each state's exact harmonic period) */
export const FRONT_PAGE_CLIP_DURATIONS_MS: Record<FrontPageClipName, number> = {
  idle: 2860, // ~2*pi / 2.2s breath cycle
  walk: 850, // exact 2*pi / 7.4s walk cycle
  dance: 780, // exact DANCE_CYCLE_SEC = 0.78s (~154 BPM)
  talk1: 2400, // thinking pose ponder & tap
  talk2: 1750, // subtle talking hand gesture
  work: 1200, // clipboard & pen scribble cycle
  suppress: 920, // exact front-page 0.92s crossbow shot & recoil cycle
  panic_idle: 800, // rapid violent head/arm trembling loop
  panic_walk: 1500, // slow hunched exhausted panic shuffle (~2*pi / 4.2s)
  panic_run: 420, // rapid frantic sprint clutching head (~2*pi / 15.5s)
  death: 1300, // 0-0.45s drop to knees -> 0.45-0.70s kneel pause -> 0.70-1.15s floor collapse + settle (non-looping)
}

/**
 * Shared procedural front-page animation evaluator for ALL 11 clip states.
 * Outputs every bone's exact `tx, ty, rot, scaleX, scaleY` (folding `flipX`
 * directly into `scaleX` so `01_weapon.png` points horizontally forward in
 * `suppress`), exact `zOverrides`, exact `brows`, `eye`, & `mouth` sprites,
 * exact `workPropsVisible` & `crossbowMode`, and dance root bounce scales.
 *
 * Used BOTH by the live front page AND by `/admin` -> `7. ANIMATOR` to sample
 * 100% authentic base keyframes!
 */
export function evaluateFrontPagePose(
  clipName: FrontPageClipName,
  timeMs: number,
  baseParts: LaverneRigPart[] = DEFAULT_LAVERNE_RIG,
): FrontPagePoseFrame {
  const durationMs = FRONT_PAGE_CLIP_DURATIONS_MS[clipName]
  const wrappedMs =
    clipName === 'death'
      ? Math.max(0, Math.min(durationMs, timeMs))
      : ((timeMs % durationMs) + durationMs) % durationMs
  const timeSec = wrappedMs / 1000

  const state: LaverneState =
    clipName === 'idle'
      ? 'IDLE'
      : clipName === 'walk'
        ? 'WALK'
        : clipName === 'dance'
          ? 'DANCE'
          : clipName === 'work'
            ? 'WORK'
            : clipName === 'suppress'
              ? 'ATTACK'
              : clipName === 'panic_idle'
                ? 'PANIC_IDLE'
                : clipName === 'panic_walk'
                  ? 'PANIC_WALK'
                  : clipName === 'panic_run'
                    ? 'PANIC_RUN'
                    : clipName === 'death'
                      ? 'DEATH'
                      : 'TALK'

  // In `suppress`, match the front page's exact 0.92s shot cadence & 5.2/s recoil decay
  const recoilAmount =
    clipName === 'suppress' ? Math.max(0, 1 - (timeSec % 0.92) * 5.2) : 0

  const rawPose = computeLavernePose({
    state,
    timeSec,
    pendulumDeg: 0,
    pendulumVel: 0,
    weaponPhase: clipName === 'suppress' ? 'aiming' : 'holstered',
    weaponDrawT: clipName === 'suppress' ? 1 : 0,
    recoilAmount,
    dropFactor: 0,
    talkVariant: clipName === 'talk2' ? 2 : 1,
    stateElapsedMs: wrappedMs,
  })

  // Fold `flipX` cleanly into `scaleX` and propagate any per-pose pivot overrides onto `parts`
  const pose: RigPoseMap = {}
  const parts: LaverneRigPart[] = baseParts.map((part) => {
    const off = rawPose[part.id]
    if (!off) return { ...part }

    const signedScaleX = (off.flipX ? -1 : 1) * (off.scaleX ?? 1)
    pose[part.id] = {
      tx: off.tx ?? 0,
      ty: off.ty ?? 0,
      rot: off.rot ?? 0,
      scaleX: signedScaleX,
      scaleY: off.scaleY ?? 1,
      pivotX: off.pivotX,
      pivotY: off.pivotY,
    }

    return {
      ...part,
      pivotX: off.pivotX ?? part.pivotX,
      pivotY: off.pivotY ?? part.pivotY,
    }
  })

  // Exact z-index overrides matching front-page LaverneStage
  const zOverrides: Partial<Record<LavernePartId, number>> = {}
  if (clipName === 'talk1') {
    zOverrides.upper_arm_l = 21
    zOverrides.hand_l = 21
    zOverrides.lower_arm_l = 21
  } else if (clipName === 'work') {
    zOverrides.upper_arm_l = 14
    zOverrides.hand_l = 14
    zOverrides.lower_arm_l = 14
  } else if (clipName === 'dance') {
    zOverrides.upper_arm_r = 22
    zOverrides.hand_r = 22
    zOverrides.lower_arm_r = 22
  } else if (clipName === 'suppress') {
    // Weapon z=12 -> computeLayerZIndex = 125:
    // strictly IN FRONT OF Torso (101), Cloak (112/123), & Arm L (31/42/53),
    // strictly BEHIND Head (130), Arm R (171/182/193), & Front Hair (200) (matches IMG_1176!)
    zOverrides.weapon = 12
  } else if (clipName === 'panic_run') {
    zOverrides.upper_arm_r = 21
    zOverrides.hand_r = 21
    zOverrides.lower_arm_r = 21
  }

  // Exact brows, eye & mouth sprites matching front-page LaverneStage
  let brows: LaverneBrowVariant = 'normal'
  let eye: LaverneEyeVariant = 'open'
  let mouth: LaverneMouthVariant = 'closed'

  if (clipName === 'dance') {
    eye = 'closed'
    mouth = 'closed'
  } else if (clipName === 'suppress') {
    eye = 'battle'
    mouth = 'battle'
  } else if (clipName === 'panic_idle' || clipName === 'panic_walk' || clipName === 'panic_run') {
    brows = 'panic'
    eye = 'panic'
    mouth = 'panic'
  } else if (clipName === 'death') {
    brows = 'panic'
    eye = 'dead'
    mouth = 'dead'
  } else if (clipName === 'talk1' || clipName === 'talk2') {
    eye = clipName === 'talk1' ? 'battle' : 'open'
    const progress = wrappedMs / durationMs
    mouth =
      progress < 0.25 ? 'a' : progress < 0.5 ? 'e' : progress < 0.75 ? 'ou' : 'closed'
  }

  // Exact dance body squash-and-stretch matching front-page LaverneStage
  let bodyScaleY = 1
  let bodyScaleX = 1
  if (clipName === 'dance') {
    const danceOmega = (timeSec / DANCE_CYCLE_SEC) * Math.PI * 2
    bodyScaleY = 0.965 + Math.abs(Math.sin(danceOmega)) * 0.065
    bodyScaleX = 1 / Math.sqrt(bodyScaleY)
  }

  return {
    parts,
    pose,
    zOverrides,
    brows,
    eye,
    mouth,
    workPropsVisible: clipName === 'work',
    crossbowMode: clipName === 'suppress' ? 'aiming_horizontal' : 'back',
    bodyScaleX,
    bodyScaleY,
    timeSec,
  }
}
