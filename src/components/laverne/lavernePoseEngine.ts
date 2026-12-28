import type {
  BonePoseOffset,
  LavernePartId,
  LaverneState,
  LaverneTalkVariant,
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
  /** Randomized talking pose variation: 1 = Thinking Pose (with battle eyes), 2 = Subtle Talk Gesture */
  talkVariant?: LaverneTalkVariant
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

const DANCE_CYCLE_SEC = 0.9375 // 128 BPM (2 beats = 0.9375s per smooth Pose A <-> Pose B bounce cycle)

/**
 * Exact BongBong Dance Pose A (Torso rotates LEFT — matches `bongdanceL.gif`):
 * - Upper leg L & R pivoted at TOP (hip); Lower leg L & R pivoted at BOTTOM (ankle/foot).
 * - Right arm rotates UP; Left arm rotates DOWN (preserving upward-tilted forearm/hand).
 */
const BONGBONG_POSE_A: RigPoseMap = {
  torso: { pivotX: 259, pivotY: 254, tx: -7, ty: -4, rot: -11 },
  weapon: { tx: 0, ty: 0, rot: 0 },
  cloak_l: { tx: 0, ty: 0, rot: 0 },
  cloak_r: { tx: 0, ty: 0, rot: 0 },
  head: { tx: -1, ty: -1, rot: -11, scaleX: 1.04, scaleY: 0.96 },
  back_hair: { rot: -8 },
  front_hair: { rot: 0 },
  upper_leg_l: { pivotX: 228, pivotY: 404, rot: 18 }, // top hip pivot -> rotates left
  lower_leg_l: { pivotX: 234, pivotY: 502, tx: 0, ty: 0, rot: -12 }, // bottom ankle pivot -> rotates left
  upper_leg_r: { pivotX: 280, pivotY: 400, rot: -18 }, // top hip pivot -> rotates right
  lower_leg_r: { pivotX: 292, pivotY: 502, tx: 0, ty: 0, rot: -10 }, // bottom ankle pivot -> rotates left
  upper_arm_r: { rot: -82 }, // Right arm rotates UP
  lower_arm_r: { rot: -42 },
  hand_r: { rot: -16 },
  upper_arm_l: { rot: 12 }, // Left arm rotates DOWN
  lower_arm_l: { rot: 34 },
  hand_l: { rot: 12 },
}

/**
 * Exact BongBong Dance Pose B (Torso rotates RIGHT — matches `bongdanceR.gif`):
 * - Upper leg L (top hip pivot) rotates right; Lower leg L (bottom ankle pivot) rotates
 *   left MORE + translates UP cleanly connected to parented Upper leg L.
 * - Upper leg R (top hip pivot) rotates left; Lower leg R (bottom ankle pivot) rotates right.
 * - Right arm rotates DOWN (rendered above `20_front_hair.png` in z-index); Left arm rotates UP.
 */
const BONGBONG_POSE_B: RigPoseMap = {
  torso: { pivotX: 259, pivotY: 254, tx: 7, ty: -4, rot: 11 },
  weapon: { tx: 0, ty: 0, rot: 0 },
  cloak_l: { tx: 0, ty: 0, rot: 0 },
  cloak_r: { tx: 0, ty: 0, rot: 0 },
  head: { tx: 1, ty: -1, rot: 11, scaleX: 0.96, scaleY: 1.04 },
  back_hair: { rot: 8 },
  front_hair: { rot: 0 },
  upper_leg_l: { pivotX: 228, pivotY: 404, rot: -18 }, // top hip pivot -> rotates right
  lower_leg_l: { pivotX: 234, pivotY: 502, tx: 12, ty: -12, rot: -24 }, // bottom ankle pivot -> rotates left MORE + translates UP
  upper_leg_r: { pivotX: 280, pivotY: 400, rot: 14 }, // top hip pivot -> rotates left
  lower_leg_r: { pivotX: 292, pivotY: 502, tx: 0, ty: 0, rot: 14 }, // bottom ankle pivot -> rotates right
  upper_arm_r: { rot: -12 }, // Right arm rotates DOWN (z-index boosted above 20_front_hair)
  lower_arm_r: { rot: -42 },
  hand_r: { rot: -16 },
  upper_arm_l: { rot: 86 }, // Left arm rotates UP
  lower_arm_l: { rot: 42 },
  hand_l: { rot: 16 },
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
    // Continuous bouncy ease-in-out between exact BongBong Pose A & Pose B (zero stops!)
    const omega = (t / DANCE_CYCLE_SEC) * Math.PI * 2
    const blend = 0.5 - 0.5 * Math.cos(omega) // 0 = Pose A, 1 = Pose B, smooth continuous curve
    const blended = lerpPose(BONGBONG_POSE_A, BONGBONG_POSE_B, blend)

    // Rhythmic double-time vertical beat bounce + subtle face squash synced to every transition
    const beatHop = -Math.abs(Math.sin(omega)) * 10
    const faceSquash = Math.sin(omega * 2 - 0.3) * 0.025

    if (blended.torso) {
      blended.torso = {
        ...blended.torso,
        ty: (blended.torso.ty ?? 0) + beatHop,
      }
    }
    if (blended.head) {
      blended.head = {
        ...blended.head,
        ty: (blended.head.ty ?? 0) + beatHop * 0.25,
        scaleX: (blended.head.scaleX ?? 1) - faceSquash,
        scaleY: (blended.head.scaleY ?? 1) + faceSquash,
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
