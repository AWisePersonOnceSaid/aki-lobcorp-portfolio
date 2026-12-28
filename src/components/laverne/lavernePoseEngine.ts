import type {
  BonePoseOffset,
  LavernePartId,
  LaverneState,
  RigPoseMap,
  WeaponCombatPhase,
} from '../../data/laverneRig'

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
    }
  }
  return out
}

/**
 * Smooth, Bouncy 4-Beat Lobotomy Corp Nugget Dance Keyframes (128 BPM = 1.875s/cycle)
 *
 * Forearm elbow bends stay strictly gentle (±15° to ±35° max) so chibi sleeves never twist
 * or separate. Beat 1 & Beat 3 use a cute horizontal Wide Pop (~74°–82° out with gentle
 * upward forearm curl, NOT a stiff V above her head).
 */
const NUGGET_DANCE_BEATS: RigPoseMap[] = [
  // Beat 0 -> 1: Right Lean
  {
    torso: { tx: 5, ty: 4, rot: 4 },
    head: { ty: 2, rot: 13 },
    back_hair: { rot: -7 },
    front_hair: { rot: 0 },
    weapon: { tx: 0, ty: 0, rot: 0 },
    cloak_l: { tx: 0, ty: 0, rot: 0 },
    cloak_r: { tx: 0, ty: 0, rot: 0 },
    // Viewer's-left arm raises bent inward toward her cheek (gentle +32° elbow bend)
    upper_arm_l: { rot: 78 },
    lower_arm_l: { rot: 32 },
    hand_l: { rot: 10 },
    // Viewer's-right arm drops relaxed DOWN along her hip
    upper_arm_r: { rot: -6 },
    lower_arm_r: { rot: -8 },
    hand_r: { rot: 0 },
    // One knee lifts/bends slightly inward (+18°), other leg planted
    upper_leg_r: { rot: -18 },
    lower_leg_r: { rot: 22 },
    upper_leg_l: { rot: 6 },
    lower_leg_l: { rot: 0 },
  },
  // Beat 1 -> 2: Wide Horizontal Pop (cute horizontal T-pose pop, NOT a V!)
  {
    torso: { tx: 0, ty: -6, rot: 0 },
    head: { ty: -2, rot: 0 },
    back_hair: { rot: 4 },
    front_hair: { rot: 0 },
    weapon: { tx: 0, ty: 0, rot: 0 },
    cloak_l: { tx: 0, ty: 0, rot: 0 },
    cloak_r: { tx: 0, ty: 0, rot: 0 },
    // BOTH arms extend horizontally outward (~76°), forearms gently curled up (+18° / -18°)
    upper_arm_l: { rot: 76 },
    lower_arm_l: { rot: 18 },
    hand_l: { rot: 6 },
    upper_arm_r: { rot: -76 },
    lower_arm_r: { rot: -18 },
    hand_r: { rot: -6 },
    // Both legs kick slightly outward into a wide cute stance (±16°)
    upper_leg_l: { rot: 16 },
    lower_leg_l: { rot: -6 },
    upper_leg_r: { rot: -16 },
    lower_leg_r: { rot: 6 },
  },
  // Beat 2 -> 3: Left Lean (Exact Mirror of Beat 0 -> 1)
  {
    torso: { tx: -5, ty: 4, rot: -4 },
    head: { ty: 2, rot: -13 },
    back_hair: { rot: 7 },
    front_hair: { rot: 0 },
    weapon: { tx: 0, ty: 0, rot: 0 },
    cloak_l: { tx: 0, ty: 0, rot: 0 },
    cloak_r: { tx: 0, ty: 0, rot: 0 },
    // Viewer's-left arm drops relaxed DOWN along her hip
    upper_arm_l: { rot: 6 },
    lower_arm_l: { rot: 8 },
    hand_l: { rot: 0 },
    // Viewer's-right arm raises bent inward toward her cheek (gentle -32° elbow bend)
    upper_arm_r: { rot: -78 },
    lower_arm_r: { rot: -32 },
    hand_r: { rot: -10 },
    // Opposite knee lifts/bends slightly inward (-18°), other leg planted
    upper_leg_l: { rot: 18 },
    lower_leg_l: { rot: -22 },
    upper_leg_r: { rot: -6 },
    lower_leg_r: { rot: 0 },
  },
  // Beat 3 -> 4: Wide Horizontal Pop (seamless loop back to Beat 0)
  {
    torso: { tx: 0, ty: -6, rot: 0 },
    head: { ty: -2, rot: 0 },
    back_hair: { rot: -4 },
    front_hair: { rot: 0 },
    weapon: { tx: 0, ty: 0, rot: 0 },
    cloak_l: { tx: 0, ty: 0, rot: 0 },
    cloak_r: { tx: 0, ty: 0, rot: 0 },
    upper_arm_l: { rot: 76 },
    lower_arm_l: { rot: 18 },
    hand_l: { rot: 6 },
    upper_arm_r: { rot: -76 },
    lower_arm_r: { rot: -18 },
    hand_r: { rot: -6 },
    upper_leg_l: { rot: 16 },
    lower_leg_l: { rot: -6 },
    upper_leg_r: { rot: -16 },
    lower_leg_r: { rot: 6 },
  },
]

const NUGGET_BEAT_SEC = 0.46875 // 128 BPM exact beat interval (1.875s per full 4-beat cycle)

/**
 * Pure procedural 2D bone pose generator for Agent Laverne's 20-part FK rig.
 *
 * NOTE: `cloak_l` and `cloak_r` keep zero rigid bone offset (`tx:0, ty:0, rot:0`)
 * because they render strictly inside the Torso bone's local transform container
 * with their top 25% locked rigidly (`stiffness = 1.0`), so they NEVER detach during
 * run, attack, or drag while their lower 75% ripples organically!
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
  } = input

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
    // Continuous 128 BPM clock (1.875s per 4-beat cycle) with smooth cosine ease-in-out!
    const beat = ((t / NUGGET_BEAT_SEC) % 4 + 4) % 4
    const currIdx = Math.floor(beat)
    const nextIdx = (currIdx + 1) % 4
    const frac = beat - currIdx

    // Smooth continuous cosine ease-in-out between beats — NEVER freezes or stalls!
    const smoothT = 0.5 - 0.5 * Math.cos(frac * Math.PI)
    const blended = lerpPose(NUGGET_DANCE_BEATS[currIdx], NUGGET_DANCE_BEATS[nextIdx], smoothT)

    // Continuous rhythmic double-time body bounce (-6px screen = -16.5 rig px every beat!)
    const doubleTimeBounceY = -Math.abs(Math.sin(beat * Math.PI)) * 16.5
    if (blended.torso) {
      blended.torso = {
        ...blended.torso,
        ty: (blended.torso.ty ?? 0) + doubleTimeBounceY,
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
    // BongBong Work Clipboard & Pen Writing Pose (props parented strictly behind holding hands!)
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
      // Left arm raised steadily holding the clipboard tucked behind Hand L
      upper_arm_l: { rot: 36 + Math.sin(t * 2.8) * 2.5 },
      lower_arm_l: { rot: 22 },
      hand_l: { rot: -8 },
      // Right arm lifted across scribbling briskly with pen tucked behind Hand R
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
    const breath = Math.sin(t * 2.6)
    const gesture = Math.sin(t * 4.2)
    const wristBeat = Math.sin(t * 6.4)
    const headAccent = Math.sin(t * 2.9)

    return {
      torso: {
        ty: breath * 2.8,
        rot: -2.2 + Math.sin(t * 1.8) * 2.4,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: Math.sin(t * 4.2 - 0.4) * 2.2,
        rot: headAccent * 5.6,
      },
      back_hair: { rot: -headAccent * 3.4 },
      front_hair: { rot: 0 },
      upper_arm_r: { rot: 52 + gesture * 14 },
      lower_arm_r: { rot: 26 + Math.cos(t * 4.2) * 14 },
      hand_r: { rot: -12 + wristBeat * 13 },
      upper_arm_l: { rot: 10 + Math.sin(t * 2.4 + 0.8) * 5 },
      lower_arm_l: { rot: 14 + Math.cos(t * 2.4) * 6 },
      hand_l: { rot: Math.sin(t * 2.4) * 4 },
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
