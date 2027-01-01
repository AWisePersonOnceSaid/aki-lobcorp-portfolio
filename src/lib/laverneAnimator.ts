import { computeLavernePose } from '../components/laverne/lavernePoseEngine'
import {
  DEFAULT_LAVERNE_RIG,
  type BonePoseOffset,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
  type RigPoseMap,
} from '../data/laverneRig'
import { isSupabaseConfigured, supabase } from './supabaseClient'

export type LaverneClipName =
  | 'idle'
  | 'walk'
  | 'dance'
  | 'talk1'
  | 'talk2'
  | 'work'
  | 'suppress'

export const LAVERNE_CLIP_META: {
  name: LaverneClipName
  label: string
  defaultDurationMs: number
  defaultLoop: boolean
  description: string
}[] = [
  { name: 'idle', label: 'IDLE', defaultDurationMs: 2800, defaultLoop: true, description: 'Standing breathing loop' },
  { name: 'walk', label: 'WALK', defaultDurationMs: 850, defaultLoop: true, description: 'Patrol walk cycle' },
  { name: 'dance', label: 'DANCE', defaultDurationMs: 780, defaultLoop: true, description: 'BongBong dance loop' },
  { name: 'talk1', label: 'TALK 1', defaultDurationMs: 2400, defaultLoop: true, description: 'Thinking pose talk' },
  { name: 'talk2', label: 'TALK 2', defaultDurationMs: 1800, defaultLoop: true, description: 'Hand-gesture talk' },
  { name: 'work', label: 'WORK', defaultDurationMs: 1200, defaultLoop: true, description: 'Clipboard scribble loop' },
  { name: 'suppress', label: 'SUPPRESS', defaultDurationMs: 1200, defaultLoop: true, description: 'Crossbow suppression stance' },
]

export type BezierCurve = [number, number, number, number] | 'step'

export interface CurvePreset {
  id: string
  label: string
  curve: BezierCurve
}

export const CURVE_PRESETS: CurvePreset[] = [
  { id: 'linear', label: 'Linear', curve: [0.33, 0.33, 0.67, 0.67] },
  { id: 'ease-in-out', label: 'Ease In-Out', curve: [0.42, 0, 0.58, 1] },
  { id: 'snappy-bounce', label: 'Snappy Bounce', curve: [0.22, 1.32, 0.36, 1] },
  { id: 'overshoot', label: 'Overshoot', curve: [0.34, 1.56, 0.64, 1] },
  { id: 'step', label: 'Step', curve: 'step' },
]

export interface BoneRigOverride {
  parent?: LavernePartId | null
  pivotX?: number
  pivotY?: number
  x?: number
  y?: number
  scaleX?: number
  scaleY?: number
  zIndex?: number
}

export type RigOverridesMap = Partial<Record<LavernePartId, BoneRigOverride>>

export interface BoneKeyframe {
  id: string
  timeMs: number
  tx: number
  ty: number
  rot: number
  scaleX: number
  scaleY: number
  /** Optional explicit zIndex swap at this keyframe (steps cleanly at timeMs) */
  zIndex?: number
  /** Easing curve from THIS keyframe to the NEXT keyframe */
  curve: BezierCurve
}

export interface SpriteKeyframe {
  id: string
  timeMs: number
  eye?: LaverneEyeVariant
  mouth?: LaverneMouthVariant
}

export interface ClipTracks {
  bones: Partial<Record<LavernePartId, BoneKeyframe[]>>
  sprites: SpriteKeyframe[]
}

export interface LaverneAnimationClip {
  clip_name: LaverneClipName
  duration_ms: number
  loop: boolean
  rig_overrides: RigOverridesMap
  tracks: ClipTracks
  updated_at?: string
}

export type LaverneAnimationMap = Partial<Record<LaverneClipName, LaverneAnimationClip>>

export interface EvaluatedClipFrame {
  parts: LaverneRigPart[]
  pose: RigPoseMap
  zOverrides: Partial<Record<LavernePartId, number>>
  eye?: LaverneEyeVariant
  mouth?: LaverneMouthVariant
}

const VALID_PART_IDS = new Set<LavernePartId>(DEFAULT_LAVERNE_RIG.map((p) => p.id))
const VALID_CLIP_NAMES = new Set<LaverneClipName>(LAVERNE_CLIP_META.map((c) => c.name))

export function makeKeyframeId(): string {
  return `kf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

/**
 * Exact 1D cubic Bezier evaluation with Newton-Raphson + bisection fallback.
 * Supports overshoot/bounce curves where y1 or y2 fall outside [0, 1].
 */
export function evaluateBezierCurve(curve: BezierCurve | undefined, progress: number): number {
  const t = Math.max(0, Math.min(1, progress))
  if (!curve) return t
  if (curve === 'step') return t >= 1 ? 1 : 0
  const [x1, y1, x2, y2] = curve
  if (t <= 0) return 0
  if (t >= 1) return 1

  const sampleX = (u: number) =>
    ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u
  const sampleDX = (u: number) =>
    (3 * (1 - 3 * x2 + 3 * x1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1
  const sampleY = (u: number) =>
    ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1 * u

  // Solve sampleX(u) = t for u in [0, 1]
  let u = t
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t
    if (Math.abs(err) < 1e-5) break
    const dx = sampleDX(u)
    if (Math.abs(dx) < 1e-6) break
    u = Math.max(0, Math.min(1, u - err / dx))
  }

  // Fallback bisection if Newton didn't converge tightly
  if (Math.abs(sampleX(u) - t) > 1e-4) {
    let lo = 0
    let hi = 1
    u = t
    for (let i = 0; i < 16; i++) {
      const val = sampleX(u)
      if (Math.abs(val - t) < 1e-5) break
      if (val < t) lo = u
      else hi = u
      u = (lo + hi) * 0.5
    }
  }

  return sampleY(u)
}

/**
 * Checks whether setting `childId.parent = candidateParentId` would introduce a cycle.
 */
export function wouldCreateParentCycle(
  parts: LaverneRigPart[],
  childId: LavernePartId,
  candidateParentId: LavernePartId | null,
): boolean {
  if (!candidateParentId) return false
  if (candidateParentId === childId) return true
  const byId = new Map<LavernePartId, LaverneRigPart>()
  for (const p of parts) byId.set(p.id, p)
  let curr: LavernePartId | null = candidateParentId
  let guard = 0
  while (curr && guard < 32) {
    if (curr === childId) return true
    curr = byId.get(curr)?.parent ?? null
    guard++
  }
  return false
}

/**
 * Applies `rig_overrides` cleanly onto a base rig while guarding against parent cycles.
 */
export function applyRigOverrides(
  baseParts: LaverneRigPart[],
  overrides: RigOverridesMap | undefined,
): LaverneRigPart[] {
  const cloned = baseParts.map((p) => ({ ...p }))
  if (!overrides) return cloned

  // First apply numeric fields (pivots, offsets, zIndex)
  for (const part of cloned) {
    const ov = overrides[part.id]
    if (!ov) continue
    if (typeof ov.pivotX === 'number' && Number.isFinite(ov.pivotX)) part.pivotX = ov.pivotX
    if (typeof ov.pivotY === 'number' && Number.isFinite(ov.pivotY)) part.pivotY = ov.pivotY
    if (typeof ov.x === 'number' && Number.isFinite(ov.x)) part.x = ov.x
    if (typeof ov.y === 'number' && Number.isFinite(ov.y)) part.y = ov.y
    if (typeof ov.zIndex === 'number' && Number.isFinite(ov.zIndex)) part.zIndex = ov.zIndex
  }

  // Then apply parent overrides one-by-one with cycle protection
  for (const part of cloned) {
    const ov = overrides[part.id]
    if (!ov || ov.parent === undefined) continue
    const nextParent = ov.parent === null ? null : VALID_PART_IDS.has(ov.parent) ? ov.parent : part.parent
    if (!wouldCreateParentCycle(cloned, part.id, nextParent)) {
      part.parent = nextParent
    }
  }

  return cloned
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Evaluates a saved/edited `LaverneAnimationClip` at an exact playback timestamp (`elapsedMs`).
 * Interpolates all bone transforms with per-keyframe cubic bezier curves, steps zIndex &
 * sprite swaps cleanly, and respects custom parenting + pivot overrides.
 */
export function evaluateAnimationClip(
  clip: LaverneAnimationClip,
  elapsedMs: number,
  baseParts: LaverneRigPart[] = DEFAULT_LAVERNE_RIG,
): EvaluatedClipFrame {
  const duration = Math.max(50, clip.duration_ms || 1000)
  const timeMs = clip.loop
    ? ((elapsedMs % duration) + duration) % duration
    : Math.max(0, Math.min(duration, elapsedMs))

  const parts = applyRigOverrides(baseParts, clip.rig_overrides)
  const pose: RigPoseMap = {}
  const zOverrides: Partial<Record<LavernePartId, number>> = {}

  for (const part of parts) {
    const ov = clip.rig_overrides?.[part.id]
    const baseSX = typeof ov?.scaleX === 'number' && Number.isFinite(ov.scaleX) ? ov.scaleX : 1
    const baseSY = typeof ov?.scaleY === 'number' && Number.isFinite(ov.scaleY) ? ov.scaleY : 1

    const rawKeys = clip.tracks.bones[part.id]
    if (!rawKeys || rawKeys.length === 0) {
      if (baseSX !== 1 || baseSY !== 1) {
        pose[part.id] = { scaleX: baseSX, scaleY: baseSY }
      }
      continue
    }

    const keys =
      rawKeys.length > 1
        ? [...rawKeys].sort((a, b) => a.timeMs - b.timeMs)
        : rawKeys

    let prev = keys[0]
    let next: BoneKeyframe | null = null
    let segStart = prev.timeMs
    let segEnd = prev.timeMs

    if (keys.length === 1) {
      next = null
    } else if (timeMs < keys[0].timeMs) {
      if (clip.loop) {
        // Wrap segment from last keyframe across duration boundary to first keyframe
        prev = keys[keys.length - 1]
        next = keys[0]
        segStart = prev.timeMs - duration
        segEnd = next.timeMs
      } else {
        prev = keys[0]
        next = null
      }
    } else if (timeMs >= keys[keys.length - 1].timeMs) {
      prev = keys[keys.length - 1]
      if (clip.loop && prev.timeMs < duration && keys[0].timeMs >= 0) {
        next = keys[0]
        segStart = prev.timeMs
        segEnd = duration + keys[0].timeMs
      } else {
        next = null
      }
    } else {
      for (let i = 0; i < keys.length - 1; i++) {
        if (timeMs >= keys[i].timeMs && timeMs <= keys[i + 1].timeMs) {
          prev = keys[i]
          next = keys[i + 1]
          segStart = prev.timeMs
          segEnd = next.timeMs
          break
        }
      }
    }

    let offset: BonePoseOffset
    if (!next || segEnd <= segStart) {
      offset = {
        tx: prev.tx,
        ty: prev.ty,
        rot: prev.rot,
        scaleX: prev.scaleX * baseSX,
        scaleY: prev.scaleY * baseSY,
      }
    } else {
      const linearT = (timeMs - segStart) / (segEnd - segStart)
      const easedT = evaluateBezierCurve(prev.curve, linearT)
      offset = {
        tx: lerpNum(prev.tx, next.tx, easedT),
        ty: lerpNum(prev.ty, next.ty, easedT),
        rot: lerpNum(prev.rot, next.rot, easedT),
        scaleX: lerpNum(prev.scaleX, next.scaleX, easedT) * baseSX,
        scaleY: lerpNum(prev.scaleY, next.scaleY, easedT) * baseSY,
      }
    }

    pose[part.id] = offset

    // Step zIndex cleanly at the latest keyframe <= timeMs that defines zIndex
    let activeZ: number | undefined
    for (const k of keys) {
      if (k.timeMs <= timeMs && typeof k.zIndex === 'number') {
        activeZ = k.zIndex
      }
    }
    if (activeZ === undefined && typeof prev.zIndex === 'number') {
      activeZ = prev.zIndex
    }
    if (activeZ !== undefined) {
      zOverrides[part.id] = activeZ
    }
  }

  // Evaluate sprite swaps track (step behavior)
  let eye: LaverneEyeVariant | undefined
  let mouth: LaverneMouthVariant | undefined
  const spriteKeys = clip.tracks.sprites
  if (spriteKeys && spriteKeys.length > 0) {
    const sorted = [...spriteKeys].sort((a, b) => a.timeMs - b.timeMs)
    for (const sk of sorted) {
      if (sk.timeMs <= timeMs) {
        if (sk.eye) eye = sk.eye
        if (sk.mouth) mouth = sk.mouth
      }
    }
    // If playhead is before first sprite keyframe in a looping clip, inherit last keyframe
    if (eye === undefined && mouth === undefined && clip.loop) {
      const last = sorted[sorted.length - 1]
      eye = last.eye
      mouth = last.mouth
    }
  }

  return { parts, pose, zOverrides, eye, mouth }
}

export function hasCustomClipContent(clip: LaverneAnimationClip | undefined | null): boolean {
  if (!clip) return false
  const hasBoneKeys = Object.values(clip.tracks.bones).some((arr) => Array.isArray(arr) && arr.length > 0)
  const hasSpriteKeys = Array.isArray(clip.tracks.sprites) && clip.tracks.sprites.length > 0
  const hasOverrides = Object.keys(clip.rig_overrides ?? {}).length > 0
  return hasBoneKeys || hasSpriteKeys || hasOverrides
}

export function createBlankClip(clipName: LaverneClipName): LaverneAnimationClip {
  const meta = LAVERNE_CLIP_META.find((m) => m.name === clipName) ?? LAVERNE_CLIP_META[0]
  return {
    clip_name: clipName,
    duration_ms: meta.defaultDurationMs,
    loop: meta.defaultLoop,
    rig_overrides: {},
    tracks: {
      bones: {},
      sprites: [],
    },
  }
}

function round1(n: number | undefined, fallback = 0): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return Math.round(n * 10) / 10
}

function round2(n: number | undefined, fallback = 1): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return Math.round(n * 100) / 100
}

/**
 * Samples Laverne's existing built-in procedural animation (`computeLavernePose`)
 * into clean, editable base keyframes for ANY of the 7 clips (`idle`, `walk`,
 * `dance`, `talk1`, `talk2`, `work`, `suppress`) so Aki can tweak existing
 * motions directly instead of starting from a blank static pose.
 */
export function createBaseAnimationClip(clipName: LaverneClipName): LaverneAnimationClip {
  const ease: BezierCurve = [0.42, 0, 0.58, 1]

  if (clipName === 'dance') {
    const kf = (
      timeMs: number,
      vals: Partial<Omit<BoneKeyframe, 'id' | 'timeMs'>>,
    ): BoneKeyframe => ({
      id: makeKeyframeId(),
      timeMs,
      tx: vals.tx ?? 0,
      ty: vals.ty ?? 0,
      rot: vals.rot ?? 0,
      scaleX: vals.scaleX ?? 1,
      scaleY: vals.scaleY ?? 1,
      zIndex: vals.zIndex,
      curve: vals.curve ?? ease,
    })
    return {
      clip_name: 'dance',
      duration_ms: 780,
      loop: true,
      rig_overrides: {
        torso: { pivotX: 259, pivotY: 254 },
        lower_arm_r: { pivotX: 303, pivotY: 332 },
        lower_leg_l: { pivotX: 231, pivotY: 437 },
        lower_leg_r: { pivotX: 286, pivotY: 435 },
      },
      tracks: {
        bones: {
          torso: [
            kf(0, { tx: -8, ty: -4, rot: 12 }),
            kf(195, { tx: 0, ty: -18, rot: 0 }),
            kf(390, { tx: 8, ty: -4, rot: -12 }),
            kf(585, { tx: 0, ty: -18, rot: 0 }),
          ],
          head: [
            kf(0, { rot: -25, scaleX: 1.03, scaleY: 0.96 }),
            kf(390, { rot: 25, scaleX: 0.96, scaleY: 1.04 }),
          ],
          back_hair: [kf(0, { rot: -6 }), kf(390, { rot: 6 })],
          upper_arm_r: [
            kf(0, { tx: 8, ty: -8, rot: -110, zIndex: 22 }),
            kf(390, { tx: 0, ty: 0, rot: -30, zIndex: 22 }),
          ],
          lower_arm_r: [
            kf(0, { tx: -6, ty: -14, rot: -104, zIndex: 23 }),
            kf(390, { tx: 0, ty: 0, rot: 2, zIndex: 23 }),
          ],
          hand_r: [
            kf(0, { rot: -14, zIndex: 22 }),
            kf(390, { rot: 0, zIndex: 22 }),
          ],
          upper_arm_l: [
            kf(0, { tx: -4, ty: 0, rot: 22 }),
            kf(390, { tx: -14, ty: 2, rot: 38 }),
          ],
          lower_arm_l: [kf(0, { rot: 6 }), kf(390, { rot: 72 })],
          hand_l: [kf(0, { rot: 4 }), kf(390, { rot: 12 })],
          upper_leg_l: [kf(0, { rot: -12 }), kf(390, { rot: 46 })],
          lower_leg_l: [kf(0, { rot: 0 }), kf(390, { rot: -34 })],
          upper_leg_r: [kf(0, { rot: -4 }), kf(390, { rot: -24 })],
          lower_leg_r: [kf(0, { rot: -54 }), kf(390, { rot: 36 })],
        },
        sprites: [{ id: makeKeyframeId(), timeMs: 0, eye: 'closed', mouth: 'closed' }],
      },
    }
  }

  // Sample real built-in procedural animation (`computeLavernePose`) for the remaining 6 clips!
  const meta = LAVERNE_CLIP_META.find((m) => m.name === clipName) ?? LAVERNE_CLIP_META[0]
  const durationMs = meta.defaultDurationMs
  const sampleCount = clipName === 'walk' ? 6 : 4
  const bones: Partial<Record<LavernePartId, BoneKeyframe[]>> = {}
  const rigOverrides: RigOverridesMap = {}

  for (let i = 0; i < sampleCount; i++) {
    const timeMs = Math.round((durationMs / sampleCount) * i)
    const timeSec = timeMs / 1000
    const poseMap = computeLavernePose({
      state:
        clipName === 'idle'
          ? 'IDLE'
          : clipName === 'walk'
            ? 'WALK'
            : clipName === 'work'
              ? 'WORK'
              : clipName === 'suppress'
                ? 'ATTACK'
                : 'TALK',
      timeSec,
      pendulumDeg: 0,
      pendulumVel: 0,
      weaponPhase: clipName === 'suppress' ? 'aiming' : 'holstered',
      weaponDrawT: clipName === 'suppress' ? 1 : 0,
      recoilAmount: clipName === 'suppress' && i === 1 ? 0.85 : 0,
      dropFactor: 0,
      talkVariant: clipName === 'talk2' ? 2 : 1,
    })

    for (const [partKey, off] of Object.entries(poseMap) as [LavernePartId, BonePoseOffset][]) {
      if (!off) continue
      const hasMotion =
        Math.abs(off.tx ?? 0) > 0.05 ||
        Math.abs(off.ty ?? 0) > 0.05 ||
        Math.abs(off.rot ?? 0) > 0.05 ||
        Math.abs((off.scaleX ?? 1) - 1) > 0.005 ||
        Math.abs((off.scaleY ?? 1) - 1) > 0.005

      // Always include zIndex overrides for special states (Talk 1 thinking arm, Work arm, Suppress crossbow)
      let zIndex: number | undefined
      if (clipName === 'talk1' && (partKey === 'upper_arm_l' || partKey === 'lower_arm_l' || partKey === 'hand_l')) {
        zIndex = 21
      } else if (clipName === 'work' && (partKey === 'upper_arm_l' || partKey === 'lower_arm_l' || partKey === 'hand_l')) {
        zIndex = 14
      } else if (clipName === 'suppress' && partKey === 'weapon') {
        zIndex = 25
      }

      if (!hasMotion && zIndex === undefined && !bones[partKey]) continue

      const arr = bones[partKey] ?? []
      arr.push({
        id: makeKeyframeId(),
        timeMs,
        tx: round1(off.tx, 0),
        ty: round1(off.ty, 0),
        rot: round1(off.rot, 0),
        scaleX: round2(off.scaleX, 1),
        scaleY: round2(off.scaleY, 1),
        zIndex,
        curve: ease,
      })
      bones[partKey] = arr
    }
  }

  // Sprite swap base keyframes matching each built-in state
  let sprites: SpriteKeyframe[] = [{ id: makeKeyframeId(), timeMs: 0, eye: 'open', mouth: 'closed' }]
  if (clipName === 'talk1') {
    sprites = [
      { id: makeKeyframeId(), timeMs: 0, eye: 'battle', mouth: 'a' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.25), eye: 'battle', mouth: 'e' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.5), eye: 'battle', mouth: 'ou' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.75), eye: 'battle', mouth: 'closed' },
    ]
  } else if (clipName === 'talk2') {
    sprites = [
      { id: makeKeyframeId(), timeMs: 0, eye: 'open', mouth: 'a' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.3), eye: 'open', mouth: 'e' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.6), eye: 'open', mouth: 'ou' },
      { id: makeKeyframeId(), timeMs: Math.round(durationMs * 0.85), eye: 'open', mouth: 'closed' },
    ]
  } else if (clipName === 'suppress') {
    sprites = [{ id: makeKeyframeId(), timeMs: 0, eye: 'battle', mouth: 'battle' }]
  }

  return {
    clip_name: clipName,
    duration_ms: durationMs,
    loop: meta.defaultLoop,
    rig_overrides: rigOverrides,
    tracks: { bones, sprites },
  }
}

/** Alias kept for backwards compatibility */
export const createStarterClip = createBaseAnimationClip

function normalizeCurve(raw: unknown): BezierCurve {
  if (raw === 'step') return 'step'
  if (
    Array.isArray(raw) &&
    raw.length === 4 &&
    raw.every((n) => typeof n === 'number' && Number.isFinite(n))
  ) {
    return [
      Math.max(0, Math.min(1, raw[0])),
      Math.max(-1, Math.min(2, raw[1])),
      Math.max(0, Math.min(1, raw[2])),
      Math.max(-1, Math.min(2, raw[3])),
    ]
  }
  return [0.42, 0, 0.58, 1]
}

function normalizeBoneKeyframe(raw: unknown): BoneKeyframe | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const timeMs = typeof o.timeMs === 'number' && Number.isFinite(o.timeMs) ? Math.max(0, Math.round(o.timeMs)) : 0
  return {
    id: typeof o.id === 'string' && o.id ? o.id : makeKeyframeId(),
    timeMs,
    tx: typeof o.tx === 'number' && Number.isFinite(o.tx) ? o.tx : 0,
    ty: typeof o.ty === 'number' && Number.isFinite(o.ty) ? o.ty : 0,
    rot: typeof o.rot === 'number' && Number.isFinite(o.rot) ? o.rot : 0,
    scaleX: typeof o.scaleX === 'number' && Number.isFinite(o.scaleX) ? o.scaleX : 1,
    scaleY: typeof o.scaleY === 'number' && Number.isFinite(o.scaleY) ? o.scaleY : 1,
    zIndex: typeof o.zIndex === 'number' && Number.isFinite(o.zIndex) ? Math.round(o.zIndex) : undefined,
    curve: normalizeCurve(o.curve),
  }
}

function normalizeEye(raw: unknown): LaverneEyeVariant | undefined {
  if (raw === 'open' || raw === 'closed' || raw === 'battle') return raw
  return undefined
}

function normalizeMouth(raw: unknown): LaverneMouthVariant | undefined {
  if (raw === 'closed' || raw === 'a' || raw === 'e' || raw === 'ou' || raw === 'battle') return raw
  return undefined
}

export function normalizeAnimationRow(raw: unknown): LaverneAnimationClip | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const clipName = row.clip_name as LaverneClipName
  if (!VALID_CLIP_NAMES.has(clipName)) return null

  const duration_ms =
    typeof row.duration_ms === 'number' && Number.isFinite(row.duration_ms)
      ? Math.max(100, Math.min(30000, Math.round(row.duration_ms)))
      : createBlankClip(clipName).duration_ms

  const loop = typeof row.loop === 'boolean' ? row.loop : true

  const rig_overrides: RigOverridesMap = {}
  if (row.rig_overrides && typeof row.rig_overrides === 'object') {
    for (const [k, v] of Object.entries(row.rig_overrides as Record<string, unknown>)) {
      const partId = k as LavernePartId
      if (!VALID_PART_IDS.has(partId) || !v || typeof v !== 'object') continue
      const ov = v as Record<string, unknown>
      const clean: BoneRigOverride = {}
      if (ov.parent === null) clean.parent = null
      else if (typeof ov.parent === 'string' && VALID_PART_IDS.has(ov.parent as LavernePartId)) {
        clean.parent = ov.parent as LavernePartId
      }
      if (typeof ov.pivotX === 'number' && Number.isFinite(ov.pivotX)) clean.pivotX = ov.pivotX
      if (typeof ov.pivotY === 'number' && Number.isFinite(ov.pivotY)) clean.pivotY = ov.pivotY
      if (typeof ov.x === 'number' && Number.isFinite(ov.x)) clean.x = ov.x
      if (typeof ov.y === 'number' && Number.isFinite(ov.y)) clean.y = ov.y
      if (typeof ov.scaleX === 'number' && Number.isFinite(ov.scaleX)) clean.scaleX = ov.scaleX
      if (typeof ov.scaleY === 'number' && Number.isFinite(ov.scaleY)) clean.scaleY = ov.scaleY
      if (typeof ov.zIndex === 'number' && Number.isFinite(ov.zIndex)) clean.zIndex = Math.round(ov.zIndex)
      if (Object.keys(clean).length > 0) rig_overrides[partId] = clean
    }
  }

  const bones: Partial<Record<LavernePartId, BoneKeyframe[]>> = {}
  const sprites: SpriteKeyframe[] = []

  if (row.tracks && typeof row.tracks === 'object') {
    const tObj = row.tracks as Record<string, unknown>
    const rawBones = (tObj.bones && typeof tObj.bones === 'object' ? tObj.bones : tObj) as Record<string, unknown>
    for (const [k, v] of Object.entries(rawBones)) {
      const partId = k as LavernePartId
      if (!VALID_PART_IDS.has(partId) || !Array.isArray(v)) continue
      const list = v
        .map(normalizeBoneKeyframe)
        .filter((item): item is BoneKeyframe => item !== null)
        .sort((a, b) => a.timeMs - b.timeMs)
      if (list.length > 0) bones[partId] = list
    }
    if (Array.isArray(tObj.sprites)) {
      for (const sRaw of tObj.sprites) {
        if (!sRaw || typeof sRaw !== 'object') continue
        const sObj = sRaw as Record<string, unknown>
        const eye = normalizeEye(sObj.eye)
        const mouth = normalizeMouth(sObj.mouth)
        if (!eye && !mouth) continue
        sprites.push({
          id: typeof sObj.id === 'string' && sObj.id ? sObj.id : makeKeyframeId(),
          timeMs:
            typeof sObj.timeMs === 'number' && Number.isFinite(sObj.timeMs)
              ? Math.max(0, Math.round(sObj.timeMs))
              : 0,
          eye,
          mouth,
        })
      }
      sprites.sort((a, b) => a.timeMs - b.timeMs)
    }
  }

  return {
    clip_name: clipName,
    duration_ms,
    loop,
    rig_overrides,
    tracks: { bones, sprites },
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  }
}

/**
 * Fetches all saved Laverne animation clips from Supabase `laverne_animations`.
 * Safely falls back to `{}` when offline or unconfigured.
 */
export async function fetchLaverneAnimations(): Promise<LaverneAnimationMap> {
  if (!isSupabaseConfigured || !supabase) return {}
  try {
    const { data, error } = await supabase
      .from('laverne_animations')
      .select('clip_name, duration_ms, loop, rig_overrides, tracks, updated_at')
    if (error || !Array.isArray(data)) return {}
    const out: LaverneAnimationMap = {}
    for (const row of data) {
      const normalized = normalizeAnimationRow(row)
      if (normalized) {
        out[normalized.clip_name] = normalized
      }
    }
    return out
  } catch {
    return {}
  }
}

/**
 * Saves (upserts) a single animation clip to Supabase `laverne_animations`.
 * Requires authenticated admin session (enforced by RLS).
 */
export async function saveLaverneAnimation(clip: LaverneAnimationClip): Promise<LaverneAnimationClip> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured in this environment.')
  }
  const payload = {
    clip_name: clip.clip_name,
    duration_ms: Math.max(100, Math.min(30000, Math.round(clip.duration_ms))),
    loop: Boolean(clip.loop),
    rig_overrides: clip.rig_overrides ?? {},
    tracks: {
      bones: clip.tracks.bones ?? {},
      sprites: clip.tracks.sprites ?? [],
    },
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('laverne_animations')
    .upsert(payload, { onConflict: 'clip_name' })
    .select('clip_name, duration_ms, loop, rig_overrides, tracks, updated_at')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return normalizeAnimationRow(data) ?? { ...clip, updated_at: payload.updated_at }
}

/**
 * Deletes a saved custom animation clip so Laverne reverts to her built-in procedural motion.
 */
export async function deleteLaverneAnimation(clipName: LaverneClipName): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured in this environment.')
  }
  const { error } = await supabase
    .from('laverne_animations')
    .delete()
    .eq('clip_name', clipName)
  if (error) {
    throw new Error(error.message)
  }
}
