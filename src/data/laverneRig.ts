/**
 * Laverne 24-File 2D Hierarchical Rig Configuration & 4 Dawn Ordeal Specs
 *
 * Canonical artwork canvas is 540x540 px — all 24 numbered PNGs in
 * `public/assets/laverne/` share this aligned coordinate space so at rest
 * (x: 0, y: 0, rotation: 0) every layer matches Aki Sato's original drawing
 * pixel-for-pixel.
 *
 * Developers can press `Alt + Shift + C` on PC (or click the discreet `[RIG]`
 * button on localhost) to open the live Rig Calibrator, tweak `{ x, y, pivotX,
 * pivotY, zIndex }`, and click "Copy Rig JSON".
 */

export const LAVERNE_CANVAS_SIZE = 540

export type LavernePartId =
  | 'weapon'
  | 'back_hair'
  | 'upper_arm_l'
  | 'hand_l'
  | 'lower_arm_l'
  | 'upper_leg_l'
  | 'upper_leg_r'
  | 'lower_leg_l'
  | 'lower_leg_r'
  | 'torso'
  | 'cloak_l'
  | 'cloak_r'
  | 'head'
  | 'brows'
  | 'eyes'
  | 'mouth'
  | 'upper_arm_r'
  | 'hand_r'
  | 'lower_arm_r'
  | 'front_hair'

export type LaverneState =
  | 'IDLE'
  | 'WALK'
  | 'DRAG'
  | 'WORK'
  | 'TALK'
  | 'ATTACK'
  | 'DANCE'
  | 'PANIC_IDLE'
  | 'PANIC_WALK'
  | 'PANIC_RUN'
  | 'DEATH'
export type WeaponCombatPhase = 'holstered' | 'drawing' | 'aiming' | 'holstering'

export type LaverneBrowVariant = 'normal' | 'panic'
export type LaverneEyeVariant = 'open' | 'closed' | 'battle' | 'panic' | 'dead'
export type LaverneMouthVariant = 'closed' | 'a' | 'e' | 'ou' | 'battle' | 'panic' | 'dead'
export type LaverneTalkVariant = 1 | 2

export type DawnOrdealType = 'crimson' | 'amber' | 'green' | 'violet'

export interface LaverneRigPart {
  id: LavernePartId
  label: string
  filename: string
  parent: LavernePartId | null
  /** Fine-tune X offset in 540x540 rig pixels */
  x: number
  /** Fine-tune Y offset in 540x540 rig pixels */
  y: number
  /** Anatomical joint pivot X in 540x540 rig pixels */
  pivotX: number
  /** Anatomical joint pivot Y in 540x540 rig pixels */
  pivotY: number
  /** Global back-to-front draw order (1..20; weapon boosts to 12 in front of torso/Arm L & behind Arm R when drawn) */
  zIndex: number
}

export const LAVERNE_BROW_FILES: Record<LaverneBrowVariant, string> = {
  normal: '14_brows.png',
  panic: '14_brows_panic.png',
}

export const LAVERNE_EYE_FILES: Record<LaverneEyeVariant, string> = {
  open: '15_eyes_open.png',
  closed: '15_eyes_closed.png',
  battle: '15_eyes_battle.png',
  panic: '15_eyes_panic.png',
  dead: '15_eyes_dead.png',
}

export const LAVERNE_MOUTH_FILES: Record<LaverneMouthVariant, string> = {
  closed: '16_mouth_closed.png',
  a: '16_mouth_a.png',
  e: '16_mouth_e.png',
  ou: '16_mouth_ou.png',
  battle: '16_mouth_battle.png',
  panic: '16_mouth_panic.png',
  dead: '16_mouth_dead.png',
}

/**
 * Spine 2D-style Verlet soft-mesh part metadata (measured tight opaque bounds in 540x540 space).
 * Top row of vertices is strictly pinned to the Head/Torso collar anchor so hair & cloak
 * ripple and billow organically without ever detaching from Laverne's body.
 */
export interface SoftMeshSpec {
  id: Extract<LavernePartId, 'back_hair' | 'front_hair' | 'cloak_l' | 'cloak_r'>
  label: string
  /** Bounding box in 540x540 rig coordinates */
  bbox: { x: number; y: number; w: number; h: number }
  cols: number
  rows: number
  /** Rest-pose spring stiffness (0.05 = loose/flowing, 1.0 = rigid) */
  stiffness: number
  /** Velocity retention per frame (0.70..0.97; higher = bouncier trailing swing) */
  damping: number
  /** Responsiveness to walk/flip/drag acceleration (0..3) */
  inertia: number
  /** Ambient organic S-wave breeze amplitude in 540x540 rig pixels */
  breeze: number
  /** Subtle vertical gravity sag/lift in 540x540 rig pixels */
  gravity: number
  /** Number of top rows pinned rigidly to Head/Torso anchor */
  pinnedRows: number
  /** Maximum vertex displacement in 540x540 rig px (cloak clamped strictly inside ±12px screen) */
  maxDisp: number
}

export const SOFT_MESH_SPECS: Record<SoftMeshSpec['id'], SoftMeshSpec> = {
  back_hair: {
    id: 'back_hair',
    label: '02 Back Hair (Ponytail)',
    bbox: { x: 274, y: 0, w: 124, h: 316 },
    cols: 3,
    rows: 6,
    stiffness: 0.18,
    damping: 0.91,
    inertia: 2.35,
    breeze: 28,
    gravity: 6,
    pinnedRows: 1,
    maxDisp: 96,
  },
  front_hair: {
    id: 'front_hair',
    label: '20 Front Hair (Skull-Locked Bangs)',
    bbox: { x: 138, y: 24, w: 252, h: 238 },
    cols: 4,
    rows: 8,
    stiffness: 1.0,
    damping: 0.76,
    inertia: 0.14,
    breeze: 2.4,
    gravity: 0,
    pinnedRows: 6, // top 65%+ (rows 0..5 of 8) rigidly locked to skull with zero lateral offset
    maxDisp: 7, // strictly <= ±2.5px on screen — bangs & side-hair NEVER separate from head
  },
  cloak_l: {
    id: 'cloak_l',
    label: '11 Cloak L (Torso-Locked Mesh)',
    bbox: { x: 164, y: 256, w: 86, h: 222 },
    cols: 3,
    rows: 8,
    stiffness: 0.28,
    damping: 0.87,
    inertia: 1.35,
    breeze: 16,
    gravity: 3,
    pinnedRows: 3, // top collar rows rigidly locked to Torso collar/shoulders (zero lag)
    maxDisp: 24, // strictly <= ±9px on screen — silky cloth ripple with zero detaching
  },
  cloak_r: {
    id: 'cloak_r',
    label: '12 Cloak R (Torso-Locked Mesh)',
    bbox: { x: 236, y: 250, w: 108, h: 232 },
    cols: 3,
    rows: 8,
    stiffness: 0.28,
    damping: 0.87,
    inertia: 1.35,
    breeze: 16,
    gravity: 3,
    pinnedRows: 3, // top collar rows rigidly locked to Torso collar/shoulders (zero lag)
    maxDisp: 24, // strictly <= ±9px on screen — silky cloth ripple with zero detaching
  },
}

/**
 * Exact 20-slot (24-file) back-to-front rig definition.
 * Bone hierarchy:
 *   torso (root)
 *    ├── weapon (01_weapon — holstered on back behind torso & back_hair; dynamically drawn into Hand R in combat)
 *    ├── cloak_l / cloak_r (strictly anchored to torso upper collar!)
 *    ├── head
 *    │    ├── back_hair
 *    │    ├── brows
 *    │    ├── eyes  (15_eyes_open / 15_eyes_closed)
 *    │    ├── mouth (16_mouth_closed / a / e / ou)
 *    │    └── front_hair
 *    ├── upper_arm_l -> lower_arm_l -> hand_l
 *    ├── upper_arm_r -> lower_arm_r -> hand_r
 *    ├── upper_leg_l -> lower_leg_l
 *    └── upper_leg_r -> lower_leg_r
 */
export const DEFAULT_LAVERNE_RIG: LaverneRigPart[] = [
  {
    id: 'weapon',
    label: '01 Crossbow (Parasite E.G.O.)',
    filename: '01_weapon.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 242,
    pivotY: 312,
    zIndex: 1,
  },
  {
    id: 'back_hair',
    label: '02 Back Hair (Ponytail)',
    filename: '02_back_hair.png',
    parent: 'head',
    x: 0,
    y: 0,
    pivotX: 318,
    pivotY: 92,
    zIndex: 2,
  },
  {
    id: 'upper_arm_l',
    label: '03 Upper Arm L',
    filename: '03_upper_arm_l.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 226,
    pivotY: 282,
    zIndex: 3,
  },
  {
    id: 'hand_l',
    label: '04 Hand L',
    filename: '04_hand_l.png',
    parent: 'lower_arm_l',
    x: 0,
    y: 0,
    pivotX: 207,
    pivotY: 379,
    zIndex: 4,
  },
  {
    id: 'lower_arm_l',
    label: '05 Lower Arm L',
    filename: '05_lower_arm_l.png',
    parent: 'upper_arm_l',
    x: 0,
    y: 0,
    pivotX: 222,
    pivotY: 330,
    zIndex: 5,
  },
  {
    id: 'upper_leg_l',
    label: '06 Upper Leg L',
    filename: '06_upper_leg_l.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 228,
    pivotY: 404,
    zIndex: 6,
  },
  {
    id: 'upper_leg_r',
    label: '07 Upper Leg R',
    filename: '07_upper_leg_r.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 280,
    pivotY: 400,
    zIndex: 7,
  },
  {
    id: 'lower_leg_l',
    label: '08 Lower Leg L',
    filename: '08_lower_leg_l.png',
    parent: 'upper_leg_l',
    x: 0,
    y: 0,
    pivotX: 236,
    pivotY: 444,
    zIndex: 8,
  },
  {
    id: 'lower_leg_r',
    label: '09 Lower Leg R',
    filename: '09_lower_leg_r.png',
    parent: 'upper_leg_r',
    x: 0,
    y: 0,
    pivotX: 288,
    pivotY: 442,
    zIndex: 9,
  },
  {
    id: 'torso',
    label: '10 Torso (Root Bone)',
    filename: '10_torso.png',
    parent: null,
    x: 0,
    y: 0,
    pivotX: 259,
    pivotY: 345,
    zIndex: 10,
  },
  {
    id: 'cloak_l',
    label: '11 Cloak L (Collar Anchor)',
    filename: '11_cloak_l.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 226,
    pivotY: 260,
    zIndex: 11,
  },
  {
    id: 'cloak_r',
    label: '12 Cloak R (Collar Anchor)',
    filename: '12_cloak_r.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 274,
    pivotY: 254,
    zIndex: 12,
  },
  {
    id: 'head',
    label: '13 Head',
    filename: '13_head.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 259,
    pivotY: 252,
    zIndex: 13,
  },
  {
    id: 'brows',
    label: '14 Brows',
    filename: '14_brows.png',
    parent: 'head',
    x: 0,
    y: 0,
    pivotX: 242,
    pivotY: 152,
    zIndex: 14,
  },
  {
    id: 'eyes',
    label: '15 Eyes (Open / Blink)',
    filename: '15_eyes_open.png',
    parent: 'head',
    x: 0,
    y: 0,
    pivotX: 244,
    pivotY: 190,
    zIndex: 15,
  },
  {
    id: 'mouth',
    label: '16 Mouth (Lip-Sync)',
    filename: '16_mouth_closed.png',
    parent: 'head',
    x: 0,
    y: 0,
    pivotX: 242,
    pivotY: 227,
    zIndex: 16,
  },
  {
    id: 'upper_arm_r',
    label: '17 Upper Arm R',
    filename: '17_upper_arm_r.png',
    parent: 'torso',
    x: 0,
    y: 0,
    pivotX: 296,
    pivotY: 282,
    zIndex: 17,
  },
  {
    id: 'hand_r',
    label: '18 Hand R',
    filename: '18_hand_r.png',
    parent: 'lower_arm_r',
    x: 0,
    y: 0,
    pivotX: 317,
    pivotY: 377,
    zIndex: 18,
  },
  {
    id: 'lower_arm_r',
    label: '19 Lower Arm R',
    filename: '19_lower_arm_r.png',
    parent: 'upper_arm_r',
    x: 0,
    y: 0,
    pivotX: 303,
    pivotY: 326,
    zIndex: 19,
  },
  {
    id: 'front_hair',
    label: '20 Front Hair',
    filename: '20_front_hair.png',
    parent: 'head',
    x: 0,
    y: 0,
    pivotX: 256,
    pivotY: 112,
    zIndex: 20,
  },
]

/** Map each spoken character to Laverne's lip-sync mouth sprite */
export function charToMouthVariant(ch: string | undefined): LaverneMouthVariant {
  if (!ch) return 'closed'
  const lower = ch.toLowerCase()
  if (lower === 'a') return 'a'
  if (lower === 'e' || lower === 'i') return 'e'
  if (lower === 'o' || lower === 'u') return 'ou'
  return 'closed'
}

/**
 * 2D Affine Matrix [a, b, c, d, e, f] corresponding to CSS `matrix(a, b, c, d, e, f)`.
 */
export type Mat2D = [number, number, number, number, number, number]

export function mulMat2D(m1: Mat2D, m2: Mat2D): Mat2D {
  const [a1, b1, c1, d1, e1, f1] = m1
  const [a2, b2, c2, d2, e2, f2] = m2
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

export function localBoneMatrix(
  pivotX: number,
  pivotY: number,
  tx: number,
  ty: number,
  rotDeg: number,
  flipX = false,
  scaleX = 1,
  scaleY = 1,
): Mat2D {
  const rad = (rotDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const sx = (flipX ? -1 : 1) * scaleX
  const sy = scaleY
  const a = cos * sx
  const b = sin * sx
  const c = -sin * sy
  const d = cos * sy
  const e = pivotX + tx - (a * pivotX + c * pivotY)
  const f = pivotY + ty - (b * pivotX + d * pivotY)
  return [a, b, c, d, e, f]
}

/**
 * Computes a local CSS `matrix(...)` string for a strictly nested DOM child bone
 * (`Torso -> Upper Arm -> Lower Arm -> Hand`) in display pixels.
 */
export function localBoneMatrixCss(
  part: LaverneRigPart,
  offset: BonePoseOffset | undefined,
  displayScale: number,
): string {
  const px = offset?.pivotX ?? part.pivotX
  const py = offset?.pivotY ?? part.pivotY
  const [a, b, c, d, e, f] = localBoneMatrix(
    px,
    py,
    part.x + (offset?.tx ?? 0),
    part.y + (offset?.ty ?? 0),
    offset?.rot ?? 0,
    Boolean(offset?.flipX),
    offset?.scaleX ?? 1,
    offset?.scaleY ?? 1,
  )
  return `matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, ${(e * displayScale).toFixed(2)}, ${(f * displayScale).toFixed(2)})`
}

export interface BonePoseOffset {
  tx?: number
  ty?: number
  rot?: number
  scaleX?: number
  scaleY?: number
  flipX?: boolean
  /** Optional per-pose pivot override in 540x540 rig pixels (e.g. top-of-torso or bottom-of-legs during dance) */
  pivotX?: number
  pivotY?: number
  /** Optional per-pose parent override (e.g. planted-foot bottom-up leg chain during dance) */
  parentOverride?: LavernePartId | null
}

export type RigPoseMap = Partial<Record<LavernePartId, BonePoseOffset>>

export interface SolvedBone {
  matrix: Mat2D
  matrixCss: string
  pivotScreenX: number
  pivotScreenY: number
}

/**
 * Compute hierarchical Forward Kinematics world CSS transforms for all 20 parts.
 * Supports dynamic weapon parent override (`torso` when holstered -> `hand_r` when drawn!),
 * per-pose dynamic pivot overrides, squash-and-stretch (`scaleX`/`scaleY`), and parent overrides.
 */
export function solveForwardKinematics(
  parts: LaverneRigPart[],
  pose: RigPoseMap,
  displayScale: number,
  weaponParentOverride?: LavernePartId | null,
): Record<LavernePartId, SolvedBone> {
  const byId = new Map<LavernePartId, LaverneRigPart>()
  for (const part of parts) {
    byId.set(part.id, part)
  }

  const worldCache = new Map<LavernePartId, Mat2D>()

  const getWorld = (id: LavernePartId): Mat2D => {
    const cached = worldCache.get(id)
    if (cached) return cached

    const part = byId.get(id)
    if (!part) return [1, 0, 0, 1, 0, 0]

    const p = pose[id]
    const px = p?.pivotX ?? part.pivotX
    const py = p?.pivotY ?? part.pivotY
    const local = localBoneMatrix(
      px,
      py,
      part.x + (p?.tx ?? 0),
      part.y + (p?.ty ?? 0),
      p?.rot ?? 0,
      Boolean(p?.flipX),
      p?.scaleX ?? 1,
      p?.scaleY ?? 1,
    )

    const parentId =
      p?.parentOverride !== undefined
        ? p.parentOverride
        : id === 'weapon' && weaponParentOverride !== undefined
          ? weaponParentOverride
          : part.parent

    const world = parentId ? mulMat2D(getWorld(parentId), local) : local
    worldCache.set(id, world)
    return world
  }

  const result = {} as Record<LavernePartId, SolvedBone>

  for (const part of parts) {
    const mat = getWorld(part.id)
    const p = pose[part.id]
    const px = p?.pivotX ?? part.pivotX
    const py = p?.pivotY ?? part.pivotY
    const [a, b, c, d, e, f] = mat
    const es = e * displayScale
    const fs = f * displayScale
    const pivotScreenX = (a * px + c * py + e) * displayScale
    const pivotScreenY = (b * px + d * py + f) * displayScale
    result[part.id] = {
      matrix: mat,
      matrixCss: `matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, ${es.toFixed(2)}, ${fs.toFixed(2)})`,
      pivotScreenX,
      pivotScreenY,
    }
  }

  return result
}

/**
 * Complete catalog of all 4 authentic Lobotomy Corporation Dawn Ordeals,
 * backed by the real animated GIFs & fallback PNGs in `public/assets/lobcorp/ordeals/`.
 */
export interface DawnOrdealConfig {
  type: DawnOrdealType
  bannerTitle: string
  bannerSubtitle: string
  quote: string
  enemyName: string
  risk: 'TETH'
  maxHp: number
  /** Theme palette for banner, glow, HP bar, and particles */
  primaryColor: string
  secondaryColor: string
  bgTint: string
  /** Animated GIFs + static PNG fallback */
  sprites: {
    idle: string
    walk: string
    action?: string
    digIn?: string
    digOut?: string
    born?: string
    dead: string
    fallback: string
  }
  /** Rendered height in px on the bottom stage */
  displayHeight: number
  /** Horizontal roam speed px/s */
  speed: number
  /** Natural facing direction of the animated walk GIF (amber bug crawls right!) */
  defaultFacing: 'left' | 'right'
}

export const DAWN_ORDEALS: Record<DawnOrdealType, DawnOrdealConfig> = {
  crimson: {
    type: 'crimson',
    bannerTitle: 'DAWN OF CRIMSON',
    bannerSubtitle: 'CHEERFUL PRANK',
    quote: '“Let us celebrate the beginning of a grand, chaotic show!”',
    enemyName: 'CRIMSON DAWN // CLOWN',
    risk: 'TETH',
    maxHp: 110,
    primaryColor: '#E63946',
    secondaryColor: '#F4A236',
    bgTint: 'rgba(43, 9, 13, 0.95)',
    sprites: {
      idle: '/assets/lobcorp/ordeals/crimson/tjzjtm-default.webp',
      walk: '/assets/lobcorp/ordeals/crimson/tjzjtm-walk.webp',
      action: '/assets/lobcorp/ordeals/crimson/tjzjtm-trick.webp',
      born: '/assets/lobcorp/ordeals/crimson/tjzjtm-born.webp',
      dead: '/assets/lobcorp/ordeals/crimson/tjzjtm-dead.webp',
      fallback: '/assets/lobcorp/ordeals/crimson/crimson_dawn_idle_sprite.png',
    },
    displayHeight: 132,
    speed: 108,
    defaultFacing: 'left',
  },
  amber: {
    type: 'amber',
    bannerTitle: 'DAWN OF AMBER',
    bannerSubtitle: 'PERFECT MEAL',
    quote: '“A hungry worm tunnels beneath the facility floor seeking flesh.”',
    enemyName: 'AMBER DAWN // WORM',
    risk: 'TETH',
    maxHp: 120,
    primaryColor: '#F4A236',
    secondaryColor: '#F7E82B',
    bgTint: 'rgba(42, 26, 6, 0.95)',
    sprites: {
      idle: '/assets/lobcorp/ordeals/amber/amber_dawn_idle_sprite.png',
      walk: '/assets/lobcorp/ordeals/amber/bug1-move.webp',
      action: '/assets/lobcorp/ordeals/amber/bug1-attack.webp',
      digIn: '/assets/lobcorp/ordeals/amber/bug1-digin.webp',
      digOut: '/assets/lobcorp/ordeals/amber/bug1-digout.webp',
      dead: '/assets/lobcorp/ordeals/amber/bug1-dead.webp',
      fallback: '/assets/lobcorp/ordeals/amber/amber_dawn_idle_sprite.png',
    },
    displayHeight: 88,
    speed: 86,
    defaultFacing: 'right',
  },
  green: {
    type: 'green',
    bannerTitle: 'DAWN OF GREEN',
    bannerSubtitle: 'DOUBT',
    quote: '“One day, a question crept into the gears: why were we made?”',
    enemyName: 'GREEN DAWN // DOUBT',
    risk: 'TETH',
    maxHp: 130,
    primaryColor: '#1EF232',
    secondaryColor: '#A7F3D0',
    bgTint: 'rgba(8, 34, 14, 0.95)',
    sprites: {
      idle: '/assets/lobcorp/ordeals/green/machine_dawn-standing.webp',
      walk: '/assets/lobcorp/ordeals/green/machine_dawn-walk.webp',
      action: '/assets/lobcorp/ordeals/green/machine_dawn-attack_01.webp',
      dead: '/assets/lobcorp/ordeals/green/machine_dawn-dead.webp',
      fallback: '/assets/lobcorp/ordeals/green/green_dawn_idle_sprite.png',
    },
    displayHeight: 156,
    speed: 68,
    defaultFacing: 'left',
  },
  violet: {
    type: 'violet',
    bannerTitle: 'DAWN OF VIOLET',
    bannerSubtitle: 'FRUIT OF UNDERSTANDING',
    quote: '“To understand what cannot be understood, it fell from above.”',
    enemyName: 'VIOLET DAWN // FRUIT',
    risk: 'TETH',
    maxHp: 125,
    primaryColor: '#B56BFF',
    secondaryColor: '#E9D5FF',
    bgTint: 'rgba(30, 12, 48, 0.95)',
    sprites: {
      idle: '/assets/lobcorp/ordeals/violet/cosmic_dawn-walk.webp',
      walk: '/assets/lobcorp/ordeals/violet/cosmic_dawn-walk.webp',
      action: '/assets/lobcorp/ordeals/violet/cosmic_dawn-walk.webp',
      dead: '/assets/lobcorp/ordeals/violet/cosmic_dawn-dead.webp',
      fallback: '/assets/lobcorp/ordeals/violet/violet_dawn_idle_sprite.png',
    },
    displayHeight: 118,
    speed: 0,
    defaultFacing: 'left',
  },
}

export const DAWN_ORDEAL_TYPES: DawnOrdealType[] = ['crimson', 'amber', 'green', 'violet']
