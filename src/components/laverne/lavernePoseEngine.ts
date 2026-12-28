import type {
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
  /** Randomized talking pose variation: 1 = Thinking Pose, 2 = Bouncy Upward Talk */
  talkVariant?: LaverneTalkVariant
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

const DANCE_CYCLE_SEC = 1.875 // 128 BPM (4 beats = 1.875s, 1 beat = 0.46875s)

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
    // =========================================================================
    // SMOOTH, BOUNCY CONTINUOUS 128 BPM DANCE (ZERO PAUSES OR STOPS!)
    // - Torso pivot moved to TOP (neck/shoulder line: 259, 254) so hips sway
    //   smoothly side-to-side like a pendulum while cloak stays glued to collar.
    // - Upper & Lower Leg pivots moved to BOTTOM (feet planted firmly at
    //   y=502, knees at y=446) via bottom-up parentOverride so legs sway & bend
    //   cleanly with the hips without sliding off the floor.
    // - Continuous bouncy trigonometric arms with follow-through phase lag and
    //   lower arms tilted more upward.
    // - Rhythmic beat-synced face/head squash-and-stretch (scaleX/Y ~0.94–1.05).
    // =========================================================================
    const omega = (t / DANCE_CYCLE_SEC) * Math.PI * 2
    const sway = Math.sin(omega) // full left-right groove wave (-1..+1)
    const swayCos = Math.cos(omega)
    const beatBounce = Math.abs(Math.sin(omega * 2)) // double-time 128 BPM bounce (0..1)
    const beatPulse = Math.sin(omega * 2 - 0.35) // smooth squash-and-stretch wave (-1..+1)

    // Hip pendulum rotation around TOP of torso (y = 254) + lively vertical bounce
    const torsoRot = sway * 11.5
    const torsoTx = sway * 9
    const torsoTy = -beatBounce * 13 + 3

    // Cute rhythmic squash-and-stretch on head/face (scaleX/scaleY ~ 0.94..1.05)
    const headScaleY = 1.0 + beatPulse * 0.05
    const headScaleX = 1.0 - beatPulse * 0.055

    // Continuous non-stop arm waves (higher upward lower-arm tilt + elastic follow-through)
    const leftArmSwing = 60 + sway * 34 + Math.sin(omega * 2) * 9
    const leftForearmTilt = 46 + Math.sin(omega - 0.45) * 18 + Math.cos(omega * 2) * 7
    const leftHandFlip = 18 + Math.sin(omega - 0.85) * 14

    const rightArmSwing = -60 + sway * 34 - Math.sin(omega * 2) * 9
    const rightForearmTilt = -46 + Math.sin(omega - 0.45) * 18 - Math.cos(omega * 2) * 7
    const rightHandFlip = -18 + Math.sin(omega - 0.85) * 14

    // Planted-foot bottom-up leg sway & knee bend synchronized to hip pendulum
    const shinSway = -sway * 7.5
    const kneeBendL = sway * 10 + (1 - beatBounce) * 5
    const kneeBendR = sway * 10 - (1 - beatBounce) * 5
    const kneeSquashY = (1 - beatBounce) * 4

    return {
      torso: {
        pivotX: 259,
        pivotY: 254, // TOP of torso (neck/shoulder line) -> smooth hip pendulum!
        tx: torsoTx,
        ty: torsoTy,
        rot: torsoRot,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        tx: swayCos * 1.5,
        ty: -beatBounce * 4,
        rot: -sway * 13.5 + Math.sin(omega * 2) * 3.2,
        scaleX: headScaleX,
        scaleY: headScaleY,
      },
      back_hair: { rot: sway * 11 + Math.sin(omega - 0.6) * 5 },
      front_hair: { rot: 0 },
      upper_arm_l: { rot: leftArmSwing },
      lower_arm_l: { rot: leftForearmTilt },
      hand_l: { rot: leftHandFlip },
      upper_arm_r: { rot: rightArmSwing },
      lower_arm_r: { rot: rightForearmTilt },
      hand_r: { rot: rightHandFlip },
      // Bottom-pivoted planted legs: lower_leg pivots at the floor (foot), upper_leg pivots at bottom (knee)
      lower_leg_l: {
        parentOverride: null,
        pivotX: 234,
        pivotY: 502,
        tx: 0,
        ty: kneeSquashY * 0.4,
        rot: shinSway,
      },
      upper_leg_l: {
        parentOverride: 'lower_leg_l',
        pivotX: 236,
        pivotY: 448,
        tx: 0,
        ty: kneeSquashY * 0.6,
        rot: kneeBendL,
      },
      lower_leg_r: {
        parentOverride: null,
        pivotX: 292,
        pivotY: 502,
        tx: 0,
        ty: kneeSquashY * 0.4,
        rot: shinSway,
      },
      upper_leg_r: {
        parentOverride: 'lower_leg_r',
        pivotX: 288,
        pivotY: 446,
        tx: 0,
        ty: kneeSquashY * 0.6,
        rot: kneeBendR,
      },
    }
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
    // BongBong Work Clipboard & Pen Writing Pose (props parented strictly to holding hands)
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
      // Left arm raised steadily holding the clipboard
      upper_arm_l: { rot: 36 + Math.sin(t * 2.8) * 2.5 },
      lower_arm_l: { rot: 22 },
      hand_l: { rot: -8 },
      // Right arm lifted across scribbling briskly with pen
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
      // =======================================================================
      // TALKING 1 — THINKING POSE
      // Left arm lifts smoothly so hand_l touches near her head/chin like she's
      // thinking, paired with subtle head tilt, gentle breathing, and lip-sync.
      // =======================================================================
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
        // Left arm lifts cleanly to rest hand near chin/cheek
        upper_arm_l: { rot: 70 + breath * 2.5 },
        lower_arm_l: { rot: 54 + fingerTap * 2.5 },
        hand_l: { rot: 16 + fingerTap * 4.5 },
        // Right arm rests relaxed at her side
        upper_arm_r: { rot: -5 + breath * 2.2 },
        lower_arm_r: { rot: -10 + Math.cos(t * 2.4) * 2.5 },
        hand_r: { rot: -4 },
      }
    }

    // =========================================================================
    // TALKING 2 — BOUNCY UPWARD TALK
    // Crisper, bouncier energetic pose (less wavy) with head and upper body
    // tilting slightly upward as she speaks.
    // =========================================================================
    const bounce = Math.abs(Math.sin(t * 5.6)) // crisp upbeat cadence
    const snap = Math.pow(bounce, 0.78)
    const accent = Math.sin(t * 2.8)

    return {
      torso: {
        ty: -snap * 6.5,
        rot: 3.4 + snap * 2.6,
      },
      weapon: { tx: 0, ty: 0, rot: 0 },
      cloak_l: { tx: 0, ty: 0, rot: 0 },
      cloak_r: { tx: 0, ty: 0, rot: 0 },
      head: {
        ty: -2.2 - snap * 3.0,
        rot: 7.2 + snap * 3.8, // head tilted slightly upward as she speaks
        scaleX: 1 - snap * 0.025,
        scaleY: 1 + snap * 0.028,
      },
      back_hair: { rot: -4 - snap * 4.2 },
      front_hair: { rot: 0 },
      upper_arm_l: { rot: 46 + snap * 14 + accent * 3 },
      lower_arm_l: { rot: 34 + snap * 11 },
      hand_l: { rot: 12 + snap * 6 },
      upper_arm_r: { rot: -32 - snap * 12 + accent * 3 },
      lower_arm_r: { rot: -26 - snap * 10 },
      hand_r: { rot: -8 - snap * 5 },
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
