import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../../context/useFacility'
import {
  DAWN_ORDEALS,
  DEFAULT_LAVERNE_RIG,
  LAVERNE_CANVAS_SIZE,
  LAVERNE_EYE_FILES,
  LAVERNE_MOUTH_FILES,
  SOFT_MESH_SPECS,
  charToMouthVariant,
  localBoneMatrixCss,
  solveForwardKinematics,
  type DawnOrdealType,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneRigPart,
  type LaverneState,
  type LaverneTalkVariant,
  type SoftMeshSpec,
  type WeaponCombatPhase,
} from '../../data/laverneRig'
import { LAVERNE_LAYERS, LOBCORP_ASSETS } from '../../data/portfolioData'
import {
  evaluateAnimationClip,
  hasCustomClipContent,
  type LaverneClipName,
} from '../../lib/laverneAnimator'
import { supabase } from '../../lib/supabaseClient'
import { assetUrl } from '../../utils/assetUrl'
import { LaverneRigCalibrator } from './LaverneRigCalibrator'
import { computeLavernePose } from './lavernePoseEngine'
import {
  createVerletMesh,
  renderVerletMeshToCanvas,
  stepVerletMesh,
  syncVerletMeshSpec,
  type VerletMeshState,
} from './verletMesh'

const DOLL_SIZE = 196
const DISPLAY_SCALE = DOLL_SIZE / LAVERNE_CANVAS_SIZE
const FLOOR_OFFSET_Y = -10 // aligns feet (y=508/540) flush with bottom edge
const GRAVITY_PX_S2 = 2250
const DRAG_THRESHOLD_PX = 6

const SOFT_MESH_IDS: SoftMeshSpec['id'][] = ['back_hair', 'front_hair', 'cloak_l', 'cloak_r']
const SOFT_MESH_SET = new Set<LavernePartId>(SOFT_MESH_IDS)
const TORSO_NESTED_IDS = new Set<LavernePartId>(['torso', 'cloak_l', 'cloak_r'])
const ARM_NESTED_IDS = new Set<LavernePartId>([
  'upper_arm_l',
  'lower_arm_l',
  'hand_l',
  'upper_arm_r',
  'lower_arm_r',
  'hand_r',
])

type OrdealAiPhase =
  | 'dropping'
  | 'roam'
  | 'trick_flash'
  | 'dig_in'
  | 'underground'
  | 'dig_out'
  | 'saw_rev'
  | 'pulse_charge'
  | 'dead'

interface ActiveOrdealEnemy {
  id: string
  type: DawnOrdealType
  name: string
  x: number
  y: number
  facing: 'left' | 'right'
  defaultFacing: 'left' | 'right'
  patrolTargetX: number
  hp: number
  maxHp: number
  speed: number
  displayHeight: number
  primaryColor: string
  secondaryColor: string
  aiPhase: OrdealAiPhase
  aiTimer: number
  /** 0 = on surface, 1 = fully burrowed below bottom edge (for smooth Amber digging) */
  burrowDepth: number
  hitFlash: number
  warpFlash: number
  dead: boolean
  deathTimer: number
  pulseScale: number
  currentSprite: string
  fallbackSprite: string
}

interface CrossbowBolt {
  id: string
  x: number
  y: number
  vx: number
  facing: 'left' | 'right'
  damage: number
  targetEnemyId: string
  createdAt: number
}

interface MuzzleFlash {
  id: string
  x: number
  y: number
  facing: 'left' | 'right'
  createdAt: number
}

interface DustPuff {
  id: string
  x: number
  y: number
  color: string
  createdAt: number
}

interface FloatingDamage {
  id: string
  x: number
  y: number
  amount: number
  createdAt: number
}

interface SpeechBubbleState {
  id: number
  tag: string
  fullText: string
  visibleChars: number
  done: boolean
}

interface RenderSnapshot {
  x: number
  y: number
  facing: 'left' | 'right'
  state: LaverneState
  talkVariant: LaverneTalkVariant
  scaleX: number
  scaleY: number
  timeSec: number
  stateElapsedMs: number
  pendulumDeg: number
  pendulumVel: number
  dropFactor: number
  weaponPhase: WeaponCombatPhase
  weaponDrawT: number
  recoilAmount: number
  eye: LaverneEyeVariant
  enemy: ActiveOrdealEnemy | null
  bolts: CrossbowBolt[]
}

function pickRandom<T>(items: readonly T[], exclude?: T): T {
  if (items.length <= 1) return items[0]
  const pool = exclude !== undefined ? items.filter((item) => item !== exclude) : items
  const list = pool.length > 0 ? pool : items
  return list[Math.floor(Math.random() * list.length)]
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function isLocalhostEnv(): boolean {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(window.location.search).get('preview') === 'public') {
    return false
  }
  const host = window.location.hostname
  return host === 'localhost' || host === '127.0.0.1' || host === '::1'
}

function cloneDefaultMeshSpecs(): Record<SoftMeshSpec['id'], SoftMeshSpec> {
  return {
    back_hair: { ...SOFT_MESH_SPECS.back_hair, bbox: { ...SOFT_MESH_SPECS.back_hair.bbox } },
    front_hair: { ...SOFT_MESH_SPECS.front_hair, bbox: { ...SOFT_MESH_SPECS.front_hair.bbox } },
    cloak_l: { ...SOFT_MESH_SPECS.cloak_l, bbox: { ...SOFT_MESH_SPECS.cloak_l.bbox } },
    cloak_r: { ...SOFT_MESH_SPECS.cloak_r, bbox: { ...SOFT_MESH_SPECS.cloak_r.bbox } },
  }
}

interface LaverneStageProps {
  /** True on iPad / landscape tablets >= 768px: disables drag-and-drop & hides Rig Calibrator */
  liteMode?: boolean
}

function resolveClipNameForState(
  state: LaverneState,
  talkVariant: LaverneTalkVariant,
): LaverneClipName | null {
  if (state === 'DANCE') return 'dance'
  if (state === 'IDLE') return 'idle'
  if (state === 'WALK') return 'walk'
  if (state === 'WORK') return 'work'
  if (state === 'ATTACK') return 'suppress'
  if (state === 'TALK') return talkVariant === 1 ? 'talk1' : 'talk2'
  return null
}

/**
 * Interactive 26-File Rigged Page Doll (Agent Laverne) + Randomized 4 Dawn Ordeals.
 *
 * - Clean game-authentic doll with zero floating buttons or debug boxes over her head.
 * - Dev / Admin (`localhost` or authenticated Supabase admin session): unlocks the
 *   discreet bottom-left `[RIG]` button & `Alt+Shift+C` Rig Calibrator drawer.
 */
export function LaverneStage({ liteMode = false }: LaverneStageProps) {
  const {
    portfolioData,
    laverneAnimations,
    activeWorkEvent,
    activeOrdeal,
    activeDialogue,
    laverneCommand,
    suppressOrdeal,
    playSfx,
  } = useFacility()

  const clipClockRef = useRef<{ key: string | null; startSec: number }>({
    key: null,
    startSec: 0,
  })

  const [rigParts, setRigParts] = useState<LaverneRigPart[]>(() =>
    DEFAULT_LAVERNE_RIG.map((p) => ({ ...p })),
  )
  const [softMeshSpecs, setSoftMeshSpecs] = useState<Record<SoftMeshSpec['id'], SoftMeshSpec>>(() =>
    cloneDefaultMeshSpecs(),
  )
  const [calibratorOpen, setCalibratorOpen] = useState(false)
  const [selectedPartId, setSelectedPartId] = useState<LavernePartId>('torso')
  const [selectedMeshId, setSelectedMeshId] = useState<SoftMeshSpec['id']>('back_hair')
  const [showBoneOverlay, setShowBoneOverlay] = useState(true)
  const [showMeshOverlay, setShowMeshOverlay] = useState(true)
  const [forcedState, setForcedState] = useState<LaverneState | null>(null)
  const [isHovered, setIsHovered] = useState(false)
  const [isLocalhost] = useState<boolean>(() => isLocalhostEnv())
  const [isAdminSession, setIsAdminSession] = useState<boolean>(false)

  // Strictly Dev (localhost) or authenticated Supabase Admin session
  const isDevOrAdmin = isLocalhost || isAdminSession

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setIsAdminSession(Boolean(data.session))
      })
      .catch(() => {
        if (active) setIsAdminSession(false)
      })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsAdminSession(Boolean(session))
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const [speech, setSpeech] = useState<SpeechBubbleState | null>(null)
  const [mouth, setMouth] = useState<LaverneMouthVariant>('closed')
  const [damagePopups, setDamagePopups] = useState<FloatingDamage[]>([])
  const [muzzleFlashes, setMuzzleFlashes] = useState<MuzzleFlash[]>([])
  const [dustPuffs, setDustPuffs] = useState<DustPuff[]>([])

  const [snap, setSnap] = useState<RenderSnapshot>(() => ({
    x: typeof window !== 'undefined' ? clamp(window.innerWidth * 0.16, 80, 260) : 160,
    y: 0,
    facing: 'right',
    state: 'IDLE',
    talkVariant: 1,
    scaleX: 1,
    scaleY: 1,
    timeSec: 0,
    stateElapsedMs: 0,
    pendulumDeg: 0,
    pendulumVel: 0,
    dropFactor: 0,
    weaponPhase: 'holstered',
    weaponDrawT: 0,
    recoilAmount: 0,
    eye: 'open',
    enemy: null,
    bolts: [],
  }))

  // Soft-mesh HTML5 Canvas refs, preloaded textures, and live Verlet simulation states
  const softCanvasRefs = useRef<Partial<Record<SoftMeshSpec['id'], HTMLCanvasElement | null>>>({})
  const softImageRefs = useRef<Partial<Record<SoftMeshSpec['id'], HTMLImageElement>>>({})
  const softMeshesRef = useRef<Record<SoftMeshSpec['id'], VerletMeshState>>({
    back_hair: createVerletMesh(SOFT_MESH_SPECS.back_hair),
    front_hair: createVerletMesh(SOFT_MESH_SPECS.front_hair),
    cloak_l: createVerletMesh(SOFT_MESH_SPECS.cloak_l),
    cloak_r: createVerletMesh(SOFT_MESH_SPECS.cloak_r),
  })

  const effectiveCalibratorOpen = !liteMode && isDevOrAdmin && calibratorOpen
  const calibratorOpenRef = useRef(effectiveCalibratorOpen)
  const showMeshOverlayRef = useRef(showMeshOverlay)
  const selectedMeshIdRef = useRef(selectedMeshId)

  useEffect(() => {
    calibratorOpenRef.current = effectiveCalibratorOpen
  }, [effectiveCalibratorOpen])

  useEffect(() => {
    showMeshOverlayRef.current = showMeshOverlay
  }, [showMeshOverlay])

  useEffect(() => {
    selectedMeshIdRef.current = selectedMeshId
  }, [selectedMeshId])

  useEffect(() => {
    for (const id of SOFT_MESH_IDS) {
      softMeshesRef.current[id] = syncVerletMeshSpec(
        softMeshesRef.current[id],
        softMeshSpecs[id],
      )
    }
  }, [softMeshSpecs])

  const simRef = useRef({
    x: typeof window !== 'undefined' ? clamp(window.innerWidth * 0.16, 80, 260) : 160,
    y: 0,
    prevX: typeof window !== 'undefined' ? clamp(window.innerWidth * 0.16, 80, 260) : 160,
    prevY: 0,
    vxSmooth: 0,
    vy: 0,
    facing: 'right' as 'left' | 'right',
    flipImpulse: 0,
    windGustX: 0,
    state: 'IDLE' as LaverneState,
    talkVariant: 1 as LaverneTalkVariant,
    aiTimer: 2.6,
    patrolTargetX: 460,
    pendulumDeg: 0,
    pendulumVel: 0,
    squashX: 1,
    squashY: 1,
    isPointerDown: false,
    isDragging: false,
    pointerId: -1,
    dragStartX: 0,
    dragStartY: 0,
    dragOffsetX: 0,
    dragOffsetY: 0,
    lastPointerX: 0,
    lastPointerTime: 0,
    dragVxSmooth: 0,
    workHoldUntil: 0,
    danceHoldUntil: 0,
    talkHoldUntil: 0,
    blinkTimer: 3.4,
    blinkClosingFor: 0,
    weaponPhase: 'holstered' as WeaponCombatPhase,
    weaponDrawT: 0,
    recoilAmount: 0,
    shotCooldown: 0.45,
    bolts: [] as CrossbowBolt[],
    enemy: null as ActiveOrdealEnemy | null,
    activeOrdealId: null as string | null,
    suppressionCalledForId: null as string | null,
    dustEmitCooldown: 0,
    lastLine: '',
  })

  const forcedStateRef = useRef<LaverneState | null>(
    !liteMode && isDevOrAdmin ? forcedState : null,
  )
  const isHoveredRef = useRef<boolean>(isHovered)
  const activeDialogueOpenRef = useRef<boolean>(Boolean(activeDialogue))
  const playSfxRef = useRef(playSfx)
  const suppressOrdealRef = useRef(suppressOrdeal)
  const speechIdRef = useRef(1)
  const lastWorkStartedRef = useRef<number>(0)

  useEffect(() => {
    forcedStateRef.current = !liteMode && isDevOrAdmin ? forcedState : null
  }, [forcedState, isDevOrAdmin, liteMode])

  useEffect(() => {
    isHoveredRef.current = isHovered
  }, [isHovered])

  useEffect(() => {
    activeDialogueOpenRef.current = Boolean(activeDialogue)
  }, [activeDialogue])

  useEffect(() => {
    playSfxRef.current = playSfx
  }, [playSfx])

  useEffect(() => {
    suppressOrdealRef.current = suppressOrdeal
  }, [suppressOrdeal])

  // Preload all 26 Laverne PNGs (binding the 4 soft-mesh textures directly)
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

  const speakLine = useCallback((tag: string, text: string, holdSec = 4.6) => {
    const sim = simRef.current
    sim.lastLine = text
    sim.talkHoldUntil = performance.now() / 1000 + holdSec
    // Randomize between Talking 1 (Thinking Pose) and Talking 2 (Bouncy Upward Talk)
    const flipChance = Math.random()
    sim.talkVariant = flipChance < 0.72 ? (sim.talkVariant === 1 ? 2 : 1) : sim.talkVariant
    speechIdRef.current += 1
    setSpeech({
      id: speechIdRef.current,
      tag,
      fullText: text,
      visibleChars: 0,
      done: false,
    })
  }, [])

  // Typewriter & vowel lip-sync driver
  useEffect(() => {
    if (!speech) return

    if (speech.done) {
      const hideTimer = window.setTimeout(() => {
        setSpeech((prev) => (prev && prev.id === speech.id ? null : prev))
        setMouth('closed')
      }, 3200)
      return () => window.clearTimeout(hideTimer)
    }

    const tick = window.setTimeout(() => {
      setSpeech((prev) => {
        if (!prev || prev.id !== speech.id) return prev
        const nextChars = prev.visibleChars + 1
        const ch = prev.fullText[nextChars - 1]
        setMouth(charToMouthVariant(ch))
        if (ch && ch !== ' ' && nextChars % 2 === 1) {
          playSfxRef.current('textBlip')
        }
        const finished = nextChars >= prev.fullText.length
        if (finished) {
          setMouth('closed')
        }
        return {
          ...prev,
          visibleChars: nextChars,
          done: finished,
        }
      })
    }, 30)

    return () => window.clearTimeout(tick)
  }, [speech])

  // Developer/Admin Rig & Mesh Calibrator shortcut: Alt + Shift + C (strictly Dev/Admin desktop ONLY)
  useEffect(() => {
    if (liteMode || !isDevOrAdmin) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        setCalibratorOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDevOrAdmin, liteMode])

  // React to Containment Unit `activeWorkEvent` -> WORK state + [WORK] dialogue
  useEffect(() => {
    if (!activeWorkEvent) return
    if (activeWorkEvent.startedAt === lastWorkStartedRef.current) return
    lastWorkStartedRef.current = activeWorkEvent.startedAt

    const sim = simRef.current
    if (!sim.isDragging && (!sim.enemy || sim.enemy.dead)) {
      sim.state = 'WORK'
      sim.workHoldUntil = performance.now() / 1000 + 4.4
      sim.facing = 'left'
    }
    const line = pickRandom(portfolioData.laverneDialogues.work, sim.lastLine)
    const timer = window.setTimeout(() => {
      speakLine(`WORK // ${activeWorkEvent.unitCode}`, line, 4.4)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [activeWorkEvent, portfolioData.laverneDialogues.work, speakLine])

  // React to remote Welfare Team Control Deck commands ([Talk] / [Dance])
  const lastCommandIdRef = useRef<number>(0)
  useEffect(() => {
    if (!laverneCommand) return
    if (laverneCommand.id === lastCommandIdRef.current) return
    lastCommandIdRef.current = laverneCommand.id

    const sim = simRef.current
    const nowSec = performance.now() / 1000

    if (laverneCommand.action === 'talk') {
      if (sim.state === 'DANCE') {
        sim.danceHoldUntil = 0
      }
      if (!sim.isDragging && (!sim.enemy || sim.enemy.dead)) {
        sim.state = 'TALK'
      }
      const line = pickRandom(portfolioData.laverneDialogues.idleClick, sim.lastLine)
      const timer = window.setTimeout(() => {
        speakLine('AGENT LAVERNE', line, 4.8)
      }, 0)
      return () => window.clearTimeout(timer)
    }

    if (laverneCommand.action === 'dance') {
      const timer = window.setTimeout(() => {
        if (sim.state === 'DANCE') {
          sim.danceHoldUntil = 0
          sim.state = 'IDLE'
        } else if (!sim.isDragging && (!sim.enemy || sim.enemy.dead)) {
          sim.danceHoldUntil = nowSec + 10
          sim.state = 'DANCE'
          setSpeech(null)
        }
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [laverneCommand, portfolioData.laverneDialogues.idleClick, speakLine])

  // React to `activeOrdeal` -> spawn the selected Dawn Ordeal (strictly 1 at a time!)
  useEffect(() => {
    const sim = simRef.current

    if (!activeOrdeal || activeOrdeal.status === 'suppressed') {
      if (sim.enemy && !sim.enemy.dead) {
        const cfg = DAWN_ORDEALS[sim.enemy.type]
        sim.enemy = {
          ...sim.enemy,
          hp: 0,
          dead: true,
          aiPhase: 'dead',
          burrowDepth: 0,
          deathTimer: 1.0,
          currentSprite: cfg.sprites.dead,
        }
      }
      if (sim.weaponPhase === 'aiming' || sim.weaponPhase === 'drawing') {
        sim.weaponPhase = 'holstering'
      }
      if (!activeOrdeal) {
        sim.activeOrdealId = null
        sim.suppressionCalledForId = null
      }
      return
    }

    if (activeOrdeal.status === 'active' && sim.activeOrdealId !== activeOrdeal.id) {
      sim.activeOrdealId = activeOrdeal.id
      sim.suppressionCalledForId = null
      sim.bolts = []

      const cfg = DAWN_ORDEALS[activeOrdeal.ordealType]
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      const spawnX =
        sim.x < vw * 0.5
          ? clamp(vw * 0.72, 420, vw - 140)
          : clamp(vw * 0.24, 130, vw - 420)

      const initialPhase: OrdealAiPhase = cfg.type === 'violet' ? 'dropping' : 'roam'
      const initialY = cfg.type === 'violet' ? 420 : 0
      const initialSprite =
        cfg.type === 'crimson' && cfg.sprites.born ? cfg.sprites.born : cfg.sprites.walk

      sim.enemy = {
        id: `${activeOrdeal.id}-${cfg.type}`,
        type: cfg.type,
        name: cfg.enemyName,
        x: spawnX,
        y: initialY,
        facing: spawnX > sim.x ? 'left' : 'right',
        defaultFacing: cfg.defaultFacing,
        patrolTargetX: clamp(spawnX + (spawnX > vw * 0.5 ? -180 : 180), 110, vw - 140),
        hp: cfg.maxHp,
        maxHp: cfg.maxHp,
        speed: cfg.speed,
        displayHeight: cfg.displayHeight,
        primaryColor: cfg.primaryColor,
        secondaryColor: cfg.secondaryColor,
        aiPhase: initialPhase,
        aiTimer: cfg.type === 'violet' ? 1.0 : 2.8,
        burrowDepth: 0,
        hitFlash: 0,
        warpFlash: cfg.type === 'crimson' ? 0.35 : 0,
        dead: false,
        deathTimer: 0,
        pulseScale: 1,
        currentSprite: initialSprite,
        fallbackSprite: cfg.sprites.fallback,
      }

      if (!sim.isDragging) {
        sim.state = 'ATTACK'
        sim.weaponPhase = 'drawing'
        sim.weaponDrawT = 0
        sim.shotCooldown = 0.65
      }

      const battleCry = pickRandom(portfolioData.laverneDialogues.suppress, sim.lastLine)
      const timer = window.setTimeout(() => {
        speakLine(`SUPPRESS // ${cfg.bannerTitle}`, battleCry, 4.2)
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [activeOrdeal, portfolioData.laverneDialogues.suppress, speakLine])

  // Main 60fps simulation: Verlet meshes, crossbow combat, Nugget Dance, & 4 Dawn Ordeal AIs
  useEffect(() => {
    let rafId = 0
    let lastTs = performance.now()
    let lastEmitTs = 0

    const spawnDust = (x: number, y: number, color: string, now: number) => {
      const id = `dust-${now}-${Math.random().toString(36).slice(2, 6)}`
      setDustPuffs((prev) => [...prev.slice(-10), { id, x, y, color, createdAt: now }])
    }

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      const timeSec = now / 1000
      const sim = simRef.current
      const vw = window.innerWidth
      const minX = 48
      const maxX = Math.max(minX + 60, vw - DOLL_SIZE - 48)

      // 1. Auto-blink (every 3.0 - 5.0s)
      if (sim.blinkClosingFor > 0) {
        sim.blinkClosingFor = Math.max(0, sim.blinkClosingFor - dt)
      } else {
        sim.blinkTimer -= dt
        if (sim.blinkTimer <= 0) {
          sim.blinkClosingFor = 0.135
          sim.blinkTimer = 3 + Math.random() * 2
        }
      }

      // 2. Squash recovery, recoil decay, flip impulse & wind gust decay
      sim.squashX += (1 - sim.squashX) * Math.min(1, dt * 13)
      sim.squashY += (1 - sim.squashY) * Math.min(1, dt * 13)
      sim.recoilAmount = Math.max(0, sim.recoilAmount - dt * 5.2)
      sim.flipImpulse *= Math.pow(0.015, dt)
      sim.windGustX *= Math.pow(0.18, dt)

      // 3. Pendulum spring-damper physics
      if (sim.isDragging) {
        const acc = -34 * sim.pendulumDeg - 5.4 * sim.pendulumVel
        sim.pendulumVel += acc * dt
        sim.pendulumDeg = clamp(sim.pendulumDeg + sim.pendulumVel * dt, -38, 38)
      } else {
        const acc = -48 * sim.pendulumDeg - 7.8 * sim.pendulumVel
        sim.pendulumVel += acc * dt
        sim.pendulumDeg += sim.pendulumVel * dt
      }

      // 4. Gravity & floor drop bounce
      if (!sim.isDragging && (sim.y > 0 || sim.vy !== 0)) {
        sim.vy -= GRAVITY_PX_S2 * dt
        sim.y += sim.vy * dt
        if (sim.y <= 0) {
          sim.y = 0
          if (Math.abs(sim.vy) > 190) {
            sim.squashX = 1.22
            sim.squashY = 0.78
            sim.vy = -sim.vy * 0.24
            playSfxRef.current('bounce')
          } else {
            sim.vy = 0
          }
        }
      }

      // 5. Update active Dawn Ordeal Enemy AI
      const enemy = sim.enemy
      if (enemy) {
        if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt)
        if (enemy.warpFlash > 0) enemy.warpFlash = Math.max(0, enemy.warpFlash - dt)
        const cfg = DAWN_ORDEALS[enemy.type]

        if (enemy.dead) {
          enemy.burrowDepth = 0
          enemy.deathTimer = Math.max(0, enemy.deathTimer - dt)
          if (enemy.deathTimer <= 0) {
            sim.enemy = null
          }
        } else if (enemy.type === 'crimson') {
          enemy.aiTimer -= dt
          if (enemy.aiPhase === 'roam') {
            enemy.currentSprite = cfg.sprites.walk
            const dx = enemy.patrolTargetX - enemy.x
            if (Math.abs(dx) < 18) {
              enemy.patrolTargetX = clamp(120 + Math.random() * (vw - 260), 100, vw - 140)
            } else {
              const dir = Math.sign(dx)
              enemy.x = clamp(enemy.x + dir * enemy.speed * dt, 90, vw - 130)
              enemy.facing = dir < 0 ? 'left' : 'right'
            }
            enemy.y = Math.abs(Math.sin(timeSec * 8.4)) * 28
            if (enemy.aiTimer <= 0) {
              enemy.aiPhase = 'trick_flash'
              enemy.aiTimer = 0.65
              enemy.currentSprite = cfg.sprites.action ?? cfg.sprites.idle
              enemy.warpFlash = 0.55
              playSfxRef.current('ordealWarp')
            }
          } else if (enemy.aiPhase === 'trick_flash') {
            enemy.y = 6
            if (enemy.aiTimer <= 0) {
              spawnDust(enemy.x, 42, '#E63946', now)
              const lavCenter = sim.x + DOLL_SIZE * 0.5
              const nextX =
                lavCenter < vw * 0.5
                  ? clamp(vw * 0.55 + Math.random() * (vw * 0.34), 380, vw - 140)
                  : clamp(110 + Math.random() * (vw * 0.34), 110, vw - 380)
              enemy.x = nextX
              enemy.patrolTargetX = clamp(
                nextX + (Math.random() > 0.5 ? 160 : -160),
                100,
                vw - 140,
              )
              enemy.warpFlash = 0.55
              spawnDust(enemy.x, 42, '#F4A236', now)
              enemy.aiPhase = 'roam'
              enemy.aiTimer = 2.9 + Math.random() * 1.1
              enemy.currentSprite = cfg.sprites.walk
            }
          }
        } else if (enemy.type === 'amber') {
          // DAWN OF AMBER: Fixed facing (bug1-move naturally faces RIGHT!) & smooth floor-locked burrow (ZERO jumping!)
          enemy.aiTimer -= dt
          enemy.y = 0
          enemy.currentSprite = cfg.sprites.walk

          if (enemy.aiPhase === 'roam') {
            enemy.burrowDepth = 0
            const dx = enemy.patrolTargetX - enemy.x
            if (Math.abs(dx) < 16) {
              enemy.patrolTargetX = clamp(120 + Math.random() * (vw - 260), 100, vw - 140)
            } else {
              const dir = Math.sign(dx)
              enemy.x = clamp(enemy.x + dir * enemy.speed * dt, 90, vw - 130)
              enemy.facing = dir < 0 ? 'left' : 'right'
            }
            if (enemy.aiTimer <= 0) {
              enemy.aiPhase = 'dig_in'
              enemy.aiTimer = 0.62
              spawnDust(enemy.x, 16, '#F4A236', now)
              playSfxRef.current('ordealWarp')
            }
          } else if (enemy.aiPhase === 'dig_in') {
            // Smoothly sink nose-down into the bottom floor edge with kicking dust (no air jump!)
            enemy.burrowDepth = clamp(1 - enemy.aiTimer / 0.62, 0, 1)
            sim.dustEmitCooldown -= dt
            if (sim.dustEmitCooldown <= 0) {
              sim.dustEmitCooldown = 0.14
              spawnDust(enemy.x + (Math.random() - 0.5) * 44, 14, '#D98A2B', now)
            }
            if (enemy.aiTimer <= 0) {
              enemy.burrowDepth = 1
              enemy.aiPhase = 'underground'
              enemy.aiTimer = 1.25
              enemy.patrolTargetX = clamp(140 + Math.random() * (vw - 280), 120, vw - 140)
            }
          } else if (enemy.aiPhase === 'underground') {
            enemy.burrowDepth = 1
            const dx = enemy.patrolTargetX - enemy.x
            if (Math.abs(dx) > 12) {
              const dir = Math.sign(dx)
              enemy.x = clamp(enemy.x + dir * 240 * dt, 100, vw - 140)
              enemy.facing = dir < 0 ? 'left' : 'right'
            }
            sim.dustEmitCooldown -= dt
            if (sim.dustEmitCooldown <= 0) {
              sim.dustEmitCooldown = 0.17
              spawnDust(enemy.x + (Math.random() - 0.5) * 28, 8, '#F4A236', now)
            }
            if (enemy.aiTimer <= 0) {
              enemy.aiPhase = 'dig_out'
              enemy.aiTimer = 0.58
              spawnDust(enemy.x, 18, '#F7E82B', now)
              playSfxRef.current('ordealWarp')
            }
          } else if (enemy.aiPhase === 'dig_out') {
            // Smoothly rise back up onto the floor (zero vertical pop/jump!)
            enemy.burrowDepth = clamp(enemy.aiTimer / 0.58, 0, 1)
            sim.dustEmitCooldown -= dt
            if (sim.dustEmitCooldown <= 0) {
              sim.dustEmitCooldown = 0.15
              spawnDust(enemy.x + (Math.random() - 0.5) * 40, 14, '#F7E82B', now)
            }
            if (enemy.aiTimer <= 0) {
              enemy.burrowDepth = 0
              enemy.aiPhase = 'roam'
              enemy.aiTimer = 3.0 + Math.random() * 1.0
            }
          }
        } else if (enemy.type === 'green') {
          enemy.aiTimer -= dt
          if (enemy.aiPhase === 'roam') {
            enemy.currentSprite = cfg.sprites.walk
            const dx = enemy.patrolTargetX - enemy.x
            if (Math.abs(dx) < 18) {
              enemy.patrolTargetX = clamp(140 + Math.random() * (vw - 280), 110, vw - 140)
            } else {
              const dir = Math.sign(dx)
              const stompCadence = 0.55 + Math.abs(Math.sin(timeSec * 3.8)) * 0.9
              enemy.x = clamp(enemy.x + dir * enemy.speed * stompCadence * dt, 90, vw - 130)
              enemy.facing = dir < 0 ? 'left' : 'right'
            }
            enemy.y = Math.abs(Math.sin(timeSec * 3.8)) * 5
            if (enemy.aiTimer <= 0) {
              enemy.aiPhase = 'saw_rev'
              enemy.aiTimer = 1.45
              enemy.currentSprite = cfg.sprites.action ?? cfg.sprites.idle
              enemy.facing = enemy.x > sim.x + DOLL_SIZE * 0.5 ? 'left' : 'right'
              spawnDust(enemy.x + (enemy.facing === 'left' ? -36 : 36), 44, '#1EF232', now)
              playSfxRef.current('slash')
            }
          } else if (enemy.aiPhase === 'saw_rev') {
            enemy.y = 0
            sim.dustEmitCooldown -= dt
            if (sim.dustEmitCooldown <= 0) {
              sim.dustEmitCooldown = 0.25
              spawnDust(
                enemy.x + (enemy.facing === 'left' ? -40 : 40),
                32 + Math.random() * 24,
                '#1EF232',
                now,
              )
            }
            if (enemy.aiTimer <= 0) {
              enemy.aiPhase = 'roam'
              enemy.aiTimer = 2.7 + Math.random() * 0.9
              enemy.currentSprite = cfg.sprites.walk
            }
          }
        } else if (enemy.type === 'violet') {
          enemy.currentSprite = cfg.sprites.walk
          if (enemy.aiPhase === 'dropping') {
            enemy.y = Math.max(0, enemy.y - 540 * dt)
            if (enemy.y <= 0) {
              enemy.aiPhase = 'pulse_charge'
              enemy.warpFlash = 0.65
              spawnDust(enemy.x - 28, 22, '#B56BFF', now)
              spawnDust(enemy.x + 28, 22, '#B56BFF', now)
              playSfxRef.current('bounce')
            }
          } else {
            enemy.y = 0
            enemy.pulseScale = 1 + Math.sin(timeSec * 6.2) * 0.085
            sim.dustEmitCooldown -= dt
            if (sim.dustEmitCooldown <= 0) {
              sim.dustEmitCooldown = 0.42
              spawnDust(enemy.x + (Math.random() - 0.5) * 60, 26, '#B56BFF', now)
            }
          }
        }
      }

      // 6. Update flying Crossbow Bolt projectiles & hit detection
      if (sim.bolts.length > 0) {
        const nextBolts: CrossbowBolt[] = []
        for (const bolt of sim.bolts) {
          bolt.x += bolt.vx * dt
          const outOfBounds = bolt.x < -80 || bolt.x > vw + 80

          const target = sim.enemy
          const canHit =
            target &&
            !target.dead &&
            target.aiPhase !== 'underground' &&
            target.aiPhase !== 'dropping' &&
            Math.abs(bolt.x - target.x) < 58

          if (canHit && target) {
            target.hp = Math.max(0, target.hp - bolt.damage)
            target.hitFlash = 0.24
            playSfxRef.current('slash')

            const hitId = `dmg-${now}-${Math.random().toString(36).slice(2, 6)}`
            setDamagePopups((prev) => [
              ...prev.slice(-6),
              {
                id: hitId,
                x: target.x + (Math.random() - 0.5) * 20,
                y: target.displayHeight + target.y + 10,
                amount: bolt.damage,
                createdAt: now,
              },
            ])
            spawnDust(target.x, 54 + target.y, '#E63946', now)

            if (target.hp <= 0) {
              const cfg = DAWN_ORDEALS[target.type]
              target.dead = true
              target.aiPhase = 'dead'
              target.burrowDepth = 0
              target.deathTimer = 1.15
              target.currentSprite = cfg.sprites.dead
              sim.weaponPhase = 'holstering'

              if (sim.activeOrdealId && sim.suppressionCalledForId !== sim.activeOrdealId) {
                sim.suppressionCalledForId = sim.activeOrdealId
                window.setTimeout(() => {
                  suppressOrdealRef.current()
                }, 850)
              }
            }
            continue
          }

          if (!outOfBounds) {
            nextBolts.push(bolt)
          }
        }
        sim.bolts = nextBolts
      }

      // 7. Determine Laverne's state, high shoulder-aim crossbow combat, & patrol
      const override = forcedStateRef.current
      const livingEnemy = sim.enemy && !sim.enemy.dead ? sim.enemy : null

      if (sim.isDragging) {
        sim.state = 'DRAG'
        sim.weaponPhase = 'holstered'
        sim.weaponDrawT = 0
      } else if (override) {
        sim.state = override
        if (override === 'ATTACK') {
          sim.weaponPhase = 'aiming'
          sim.weaponDrawT = Math.min(1, sim.weaponDrawT + dt * 3.2)
          sim.shotCooldown -= dt
          if (sim.shotCooldown <= 0) {
            sim.shotCooldown = 1.1
            sim.recoilAmount = 1
          }
        } else {
          sim.weaponPhase = 'holstered'
          sim.weaponDrawT = 0
        }
        if (override === 'DRAG') {
          sim.pendulumDeg = Math.sin(timeSec * 3.2) * 18
        }
      } else if (livingEnemy) {
        sim.state = 'ATTACK'
        const lavCenter = sim.x + DOLL_SIZE * 0.5
        const dx = livingEnemy.x - lavCenter
        const desiredFacing = dx < 0 ? 'left' : 'right'
        if (sim.facing !== desiredFacing) {
          sim.facing = desiredFacing
          sim.flipImpulse = desiredFacing === 'right' ? 14 : -14
        }

        if (Math.abs(dx) < 165 && livingEnemy.aiPhase !== 'underground') {
          const retreatDir = dx >= 0 ? -1 : 1
          sim.x = clamp(sim.x + retreatDir * 110 * dt, minX, maxX)
        }

        if (sim.weaponPhase === 'holstered' || sim.weaponPhase === 'holstering') {
          sim.weaponPhase = 'drawing'
        }

        if (sim.weaponPhase === 'drawing') {
          sim.weaponDrawT = Math.min(1, sim.weaponDrawT + dt * 2.7)
          if (sim.weaponDrawT >= 1) {
            sim.weaponPhase = 'aiming'
            sim.shotCooldown = 0.22
          }
        } else if (sim.weaponPhase === 'aiming') {
          sim.weaponDrawT = 1
          sim.shotCooldown -= dt

          const enemyTargetable =
            livingEnemy.aiPhase !== 'underground' && livingEnemy.aiPhase !== 'dropping'
          if (sim.shotCooldown <= 0 && enemyTargetable) {
            sim.shotCooldown = 0.92
            sim.recoilAmount = 1.0
            playSfxRef.current('crossbowShot')

            const muzzleX = sim.facing === 'left' ? sim.x + 28 : sim.x + DOLL_SIZE - 28
            const muzzleY = 96 + sim.y
            const boltId = `bolt-${now}-${Math.random().toString(36).slice(2, 6)}`
            const speed = 780

            sim.bolts.push({
              id: boltId,
              x: muzzleX,
              y: muzzleY,
              vx: sim.facing === 'left' ? -speed : speed,
              facing: sim.facing,
              damage: 25 + Math.floor(Math.random() * 9),
              targetEnemyId: livingEnemy.id,
              createdAt: now,
            })

            setMuzzleFlashes((prev) => [
              ...prev.slice(-4),
              {
                id: boltId,
                x: muzzleX,
                y: muzzleY,
                facing: sim.facing,
                createdAt: now,
              },
            ])
          }
        }
      } else if (sim.weaponPhase === 'holstering' || sim.weaponDrawT > 0) {
        sim.weaponPhase = 'holstering'
        sim.weaponDrawT = Math.max(0, sim.weaponDrawT - dt * 2.5)
        if (sim.weaponDrawT <= 0) {
          sim.weaponPhase = 'holstered'
          sim.state = 'IDLE'
          sim.aiTimer = 2.0
        }
      } else if (timeSec < sim.workHoldUntil) {
        sim.state = 'WORK'
      } else if (timeSec < sim.danceHoldUntil) {
        sim.state = 'DANCE'
      } else if (timeSec < sim.talkHoldUntil && sim.state === 'TALK') {
        // Hold TALK pose
      } else {
        if (sim.state !== 'IDLE' && sim.state !== 'WALK') {
          sim.state = 'IDLE'
          sim.aiTimer = 2.4 + Math.random() * 2.2
        }

        if (activeDialogueOpenRef.current || isHoveredRef.current) {
          sim.state = 'IDLE'
        } else if (sim.state === 'IDLE') {
          sim.aiTimer -= dt
          if (sim.aiTimer <= 0) {
            sim.state = 'WALK'
            let candidate = minX + Math.random() * (maxX - minX)
            if (Math.abs(candidate - sim.x) < 150) {
              candidate = sim.x < (minX + maxX) / 2 ? maxX - 60 : minX + 60
            }
            sim.patrolTargetX = clamp(candidate, minX, maxX)
          }
        } else if (sim.state === 'WALK') {
          const dx = sim.patrolTargetX - sim.x
          if (Math.abs(dx) < 12) {
            sim.state = 'IDLE'
            sim.aiTimer = 3.2 + Math.random() * 3.4
          } else {
            const walkSpeed = 78
            const nextFacing = dx < 0 ? 'left' : 'right'
            if (sim.facing !== nextFacing) {
              sim.facing = nextFacing
              sim.flipImpulse = nextFacing === 'right' ? 14 : -14
            }
            sim.x = clamp(sim.x + Math.sign(dx) * walkSpeed * dt, minX, maxX)
          }
        }
      }

      sim.x = clamp(sim.x, minX, maxX)

      // 8. Step Spine 2D Verlet Soft-Mesh Physics (Torso-locked top 25% cloak <= ±12px + lush hair sway!)
      const rawVx = (sim.x - sim.prevX) / dt
      const rawVy = (sim.y - sim.prevY) / dt
      sim.prevX = sim.x
      sim.prevY = sim.y
      sim.vxSmooth += (rawVx - sim.vxSmooth) * Math.min(1, dt * 14)

      const dropFactor =
        !sim.isDragging && sim.y > 4 && sim.vy < -35 ? clamp(-sim.vy / 620, 0, 1) : 0

      const facingSign = sim.facing === 'right' ? -1 : 1
      const walkTrail = sim.state === 'WALK' ? 18 : 0
      const recoilWhip = sim.recoilAmount * 20
      // Crisp 128 BPM Nugget Dance rhythmic bounce impulse for hair & cloak
      const danceBeat = Math.sin((timeSec / 0.46875) * Math.PI)
      const danceBounceX = sim.state === 'DANCE' ? danceBeat * 14 : 0
      const inertiaX =
        clamp(-sim.vxSmooth * 0.22 * facingSign, -48, 48) +
        walkTrail +
        recoilWhip +
        danceBounceX +
        sim.pendulumDeg * 0.95 +
        sim.windGustX * facingSign
      const inertiaY = clamp(rawVy * 0.08, -24, 24)
      const impulseX = sim.flipImpulse * facingSign
      const turbulence =
        sim.state === 'DRAG'
          ? 1.7
          : sim.state === 'DANCE'
            ? 1.6
            : sim.state === 'WALK'
              ? 1.2
              : Math.abs(sim.windGustX) > 6
                ? 1.8
                : 0.6

      const drawWireframes = calibratorOpenRef.current && showMeshOverlayRef.current
      const activeMeshId = selectedMeshIdRef.current

      for (const partId of SOFT_MESH_IDS) {
        const mesh = softMeshesRef.current[partId]
        const isCloakL = partId === 'cloak_l'
        const isCloakR = partId === 'cloak_r'
        const isFrontHair = partId === 'front_hair'
        // Cloak L & R sway opposite each other on idle & flare opposite on dropping (clamped <= ±9px!)
        const breezeSign = isCloakL ? -1 : 1
        let outwardFlareX = 0
        if (isCloakL) {
          outwardFlareX = -(dropFactor * 20 + (sim.state === 'IDLE' ? 4 : sim.state === 'DANCE' ? 7 : 0))
        } else if (isCloakR) {
          outwardFlareX = dropFactor * 20 + (sim.state === 'IDLE' ? 4 : sim.state === 'DANCE' ? 7 : 0)
        }
        const dropLiftY = isFrontHair
          ? -dropFactor * 3
          : isCloakL || isCloakR
            ? -dropFactor * 14
            : -dropFactor * 42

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
          timeSec,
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

      // 9. Commit React visual snapshot smoothly (~55-60fps)
      // - DANCE: closed eyes (15_eyes_closed.png)
      // - ATTACK / drawn crossbow OR Talk 1 (Thinking Pose): battle eyes (15_eyes_battle.png)
      // - Default: open eyes with natural periodic blinks
      const isBattleMode = sim.state === 'ATTACK' || sim.weaponPhase !== 'holstered'
      const isThinkingTalk = sim.state === 'TALK' && sim.talkVariant === 1
      const eyeVariant: LaverneEyeVariant =
        sim.state === 'DANCE'
          ? 'closed'
          : isBattleMode || isThinkingTalk
            ? sim.blinkClosingFor > 0
              ? 'closed'
              : 'battle'
            : sim.blinkClosingFor > 0
              ? 'closed'
              : 'open'

      const stateClockKey = `${sim.state}:${sim.talkVariant}`
      if (clipClockRef.current.key !== stateClockKey) {
        clipClockRef.current = { key: stateClockKey, startSec: timeSec }
      }
      const stateElapsedMs = Math.max(0, (timeSec - clipClockRef.current.startSec) * 1000)

      if (now - lastEmitTs >= 17) {
        lastEmitTs = now
        setSnap({
          x: sim.x,
          y: sim.y,
          facing: sim.facing,
          state: sim.state,
          talkVariant: sim.talkVariant,
          scaleX: sim.squashX,
          scaleY: sim.squashY,
          timeSec,
          stateElapsedMs,
          pendulumDeg: sim.pendulumDeg,
          pendulumVel: sim.pendulumVel,
          dropFactor,
          weaponPhase: sim.weaponPhase,
          weaponDrawT: sim.weaponDrawT,
          recoilAmount: sim.recoilAmount,
          eye: eyeVariant,
          enemy: sim.enemy ? { ...sim.enemy } : null,
          bolts: sim.bolts.map((b) => ({ ...b })),
        })
      }

      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  // Expire transient combat VFX
  useEffect(() => {
    if (damagePopups.length === 0 && muzzleFlashes.length === 0 && dustPuffs.length === 0) return
    const timer = window.setTimeout(() => {
      const now = performance.now()
      setDamagePopups((prev) => prev.filter((p) => now - p.createdAt < 950))
      setMuzzleFlashes((prev) => prev.filter((f) => now - f.createdAt < 240))
      setDustPuffs((prev) => prev.filter((d) => now - d.createdAt < 520))
    }, 220)
    return () => window.clearTimeout(timer)
  }, [damagePopups, muzzleFlashes, dustPuffs])

  // Pointer handlers: Desktop gets Drag & Drop + Tap; Tablet Lite Mode gets pure Tap-to-Talk (zero scroll hijack!)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (liteMode) {
      // Tablet Lite Mode: never capture pointer or hijack scrolling — tap handled cleanly on click!
      return
    }
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)

    const sim = simRef.current
    sim.isPointerDown = true
    sim.isDragging = false
    sim.pointerId = e.pointerId
    sim.dragStartX = e.clientX
    sim.dragStartY = e.clientY
    sim.dragOffsetX = e.clientX - sim.x
    const bottomY = window.innerHeight - DOLL_SIZE - FLOOR_OFFSET_Y - sim.y
    sim.dragOffsetY = e.clientY - bottomY
    sim.lastPointerX = e.clientX
    sim.lastPointerTime = performance.now()
    sim.dragVxSmooth = 0
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (liteMode) return
    const sim = simRef.current
    if (!sim.isPointerDown || sim.pointerId !== e.pointerId) return

    const dist = Math.hypot(e.clientX - sim.dragStartX, e.clientY - sim.dragStartY)
    if (!sim.isDragging && dist > DRAG_THRESHOLD_PX) {
      sim.isDragging = true
      sim.state = 'DRAG'
      sim.vy = 0
      const line = pickRandom(portfolioData.laverneDialogues.dragged, sim.lastLine)
      speakLine('DRAGGED // ALERT', line, 4.4)
    }

    if (sim.isDragging) {
      const now = performance.now()
      const dt = Math.max(0.008, (now - sim.lastPointerTime) / 1000)
      const vx = (e.clientX - sim.lastPointerX) / dt
      sim.lastPointerX = e.clientX
      sim.lastPointerTime = now

      sim.dragVxSmooth += (vx - sim.dragVxSmooth) * 0.35

      if (sim.dragVxSmooth > 55 && sim.facing !== 'right') {
        sim.facing = 'right'
        sim.flipImpulse = 16
      } else if (sim.dragVxSmooth < -55 && sim.facing !== 'left') {
        sim.facing = 'left'
        sim.flipImpulse = -16
      }

      const facingSign = sim.facing === 'left' ? 1 : -1
      sim.pendulumVel += clamp(-vx * 0.055 * facingSign, -260, 260) * dt * 12

      const maxX = Math.max(100, window.innerWidth - DOLL_SIZE - 16)
      sim.x = clamp(e.clientX - sim.dragOffsetX, 16, maxX)
      const desiredTop = e.clientY - sim.dragOffsetY
      const floorTop = window.innerHeight - DOLL_SIZE - FLOOR_OFFSET_Y
      sim.y = clamp(floorTop - desiredTop, 0, Math.max(120, window.innerHeight - DOLL_SIZE - 64))
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (liteMode) return
    const sim = simRef.current
    if (!sim.isPointerDown || sim.pointerId !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    const wasDragging = sim.isDragging
    sim.isPointerDown = false
    sim.isDragging = false
    sim.pointerId = -1

    if (wasDragging) {
      sim.vy = 0
      if (sim.y > 40) {
        const dropLine = pickRandom(portfolioData.laverneDialogues.dragged, sim.lastLine)
        speakLine('DRAGGED // DROP', dropLine, 3.8)
      }
      const hasLivingEnemy = Boolean(sim.enemy && !sim.enemy.dead)
      sim.state = hasLivingEnemy ? 'ATTACK' : 'IDLE'
      if (hasLivingEnemy) {
        sim.weaponPhase = 'drawing'
      }
      sim.aiTimer = 2.6
    } else {
      if (!sim.enemy || sim.enemy.dead) {
        sim.state = 'TALK'
      }
      const line = pickRandom(portfolioData.laverneDialogues.idleClick, sim.lastLine)
      speakLine('AGENT LAVERNE', line, 4.8)
    }
  }

  // Tablet Lite Mode clean tap-to-talk handler (never interferes with touch scroll!)
  const handleLiteTap = () => {
    if (!liteMode) return
    const sim = simRef.current
    if (!sim.enemy || sim.enemy.dead) {
      sim.state = 'TALK'
    }
    const line = pickRandom(portfolioData.laverneDialogues.idleClick, sim.lastLine)
    speakLine('AGENT LAVERNE', line, 4.8)
  }

  // Check if a custom saved clip exists in Supabase `laverne_animations` for the active state
  const activeClipName = resolveClipNameForState(snap.state, snap.talkVariant)
  const savedCustomClip = activeClipName ? laverneAnimations[activeClipName] : undefined
  const useCustomClip = Boolean(savedCustomClip && hasCustomClipContent(savedCustomClip))

  const customFrame =
    useCustomClip && savedCustomClip
      ? evaluateAnimationClip(savedCustomClip, snap.stateElapsedMs, rigParts)
      : null

  // Compute current pose & hierarchical 2D FK world transforms (custom Supabase clip OR procedural fallback)
  const pose = customFrame
    ? customFrame.pose
    : computeLavernePose({
        state: snap.state,
        timeSec: snap.timeSec,
        pendulumDeg: snap.pendulumDeg,
        pendulumVel: snap.pendulumVel,
        weaponPhase: snap.weaponPhase,
        weaponDrawT: snap.weaponDrawT,
        recoilAmount: snap.recoilAmount,
        dropFactor: snap.dropFactor,
        talkVariant: snap.talkVariant,
      })

  const effectiveRigParts = customFrame ? customFrame.parts : rigParts
  const fk = solveForwardKinematics(
    effectiveRigParts,
    pose,
    DISPLAY_SCALE,
    customFrame ? undefined : 'torso',
  )
  const weaponInFront = snap.weaponDrawT >= 0.45
  const canvasPixelSize = Math.round(DOLL_SIZE * 2)

  // Fierce battle mouth (`16_mouth_battle.png`) automatically activates when drawing/aiming crossbow
  const isBattleFace = snap.state === 'ATTACK' || snap.weaponPhase !== 'holstered'
  const effectiveEye: LaverneEyeVariant = customFrame?.eye ?? snap.eye
  const effectiveMouth: LaverneMouthVariant =
    customFrame?.mouth ??
    (isBattleFace && (mouth === 'closed' || snap.recoilAmount > 0.15) ? 'battle' : mouth)

  // Extract Torso+Cloak and Arm L/R parts for strictly nested DOM bone containers (procedural mode)
  const torsoPart = rigParts.find((p) => p.id === 'torso')!
  const cloakLPart = rigParts.find((p) => p.id === 'cloak_l')!
  const cloakRPart = rigParts.find((p) => p.id === 'cloak_r')!
  const upperArmLPart = rigParts.find((p) => p.id === 'upper_arm_l')!
  const lowerArmLPart = rigParts.find((p) => p.id === 'lower_arm_l')!
  const handLPart = rigParts.find((p) => p.id === 'hand_l')!
  const upperArmRPart = rigParts.find((p) => p.id === 'upper_arm_r')!
  const lowerArmRPart = rigParts.find((p) => p.id === 'lower_arm_r')!
  const handRPart = rigParts.find((p) => p.id === 'hand_r')!
  const otherParts = rigParts.filter(
    (p) => !TORSO_NESTED_IDS.has(p.id) && !ARM_NESTED_IDS.has(p.id),
  )

  // During procedural BongBong DANCE:
  // - ARMBAND ARM (`17_upper_arm_r` -> `19_lower_arm_r` -> `18_hand_r`, Viewer's LEFT under scaleX(-1))
  //   renders strictly ABOVE `13_head.png` (z13) and `20_front_hair.png` (z20) at zIndex 22
  //   so her cheek-fist overlaps the left side of her face cleanly!
  // - NO-BAND ARM (`03_upper_arm_l`) stays behind torso/head during DANCE (zIndex 3) and
  //   only lifts to zIndex 21 during Talk 1 (Thinking Pose).
  const leftArmZIndex =
    snap.state === 'TALK' && snap.talkVariant === 1
      ? 21
      : snap.state === 'WORK'
        ? 14
        : upperArmLPart.zIndex

  const rightArmZIndex = snap.state === 'DANCE' ? 22 : upperArmRPart.zIndex

  // Subtle rhythmic body squash-and-stretch (scaleY 0.965 -> 1.03) synced to 0.78s (~154 BPM) procedural dance
  const danceOmega = (snap.timeSec / 0.78) * Math.PI * 2
  const danceBodyScaleY =
    !useCustomClip && snap.state === 'DANCE' ? 0.965 + Math.abs(Math.sin(danceOmega)) * 0.065 : 1
  const danceBodyScaleX = !useCustomClip && snap.state === 'DANCE' ? 1 / Math.sqrt(danceBodyScaleY) : 1
  // Keep ARMBAND ARM (`17_upper_arm_r`) consistently on Viewer's LEFT side during DANCE!
  const effectiveFacing = snap.state === 'DANCE' ? 'right' : snap.facing

  return (
    <div
      id="laverne-pc-stage"
      data-laverne-state={snap.state}
      data-weapon-phase={snap.weaponPhase}
      data-lite-mode={liteMode ? 'true' : 'false'}
      className="pointer-events-none fixed inset-0 z-35 overflow-hidden select-none"
    >
      {/* ================================================================
          AUTHENTIC RANDOMIZED DAWN ORDEAL ENEMY (STRICTLY ONE AT A TIME)
         ================================================================ */}
      {snap.enemy && (
        <div
          key={snap.enemy.id}
          data-ordeal-enemy={snap.enemy.type}
          data-ordeal-phase={snap.enemy.aiPhase}
          className="pointer-events-none absolute bottom-0 will-change-transform"
          style={{
            left: `${snap.enemy.x - 84}px`,
            width: '168px',
            transform: `translateY(${-snap.enemy.y}px) scale(${
              snap.enemy.dead ? 0.8 + snap.enemy.deathTimer * 0.2 : snap.enemy.pulseScale
            })`,
            opacity:
              snap.enemy.aiPhase === 'underground'
                ? 0
                : snap.enemy.dead
                  ? Math.max(0.15, snap.enemy.deathTimer / 1.15)
                  : 1,
          }}
        >
          {snap.enemy.aiPhase !== 'underground' && (
            <div
              className="mb-1.5 border bg-[#0A0508]/92 px-2 py-1"
              style={{
                borderColor: snap.enemy.primaryColor,
                boxShadow: `0 0 14px ${snap.enemy.primaryColor}66`,
              }}
            >
              <div className="flex items-center justify-between font-mono text-[8px] font-bold tracking-[0.08em] uppercase">
                <span className="truncate" style={{ color: snap.enemy.primaryColor }}>
                  {snap.enemy.name}
                </span>
                <span className="ml-1 shrink-0 text-[#F4F39E]">
                  {snap.enemy.hp}/{snap.enemy.maxHp}
                </span>
              </div>
              <div className="mt-0.5 h-2 w-full overflow-hidden border border-[#5A1118] bg-[#1E070A]">
                <div
                  className="h-full bg-gradient-to-r from-[#B80F1D] via-[#E61E2A] to-[#FF5964] transition-[width] duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (snap.enemy.hp / snap.enemy.maxHp) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {snap.enemy.type === 'violet' && !snap.enemy.dead && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-2 h-24 rounded-full animate-violet-pulse"
              style={{
                background:
                  'radial-gradient(circle, rgba(181,107,255,0.45) 0%, rgba(157,78,221,0.12) 60%, transparent 75%)',
              }}
            />
          )}

          {snap.enemy.warpFlash > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full"
              style={{
                background: `radial-gradient(circle, ${snap.enemy.primaryColor}95 0%, transparent 70%)`,
                opacity: Math.min(1, snap.enemy.warpFlash * 1.8),
              }}
            />
          )}

          {/* Floor-clipped sprite box so Amber Worm sinks/rises smoothly into the floor without jumping! */}
          <div
            className="relative flex w-full items-end justify-center overflow-hidden pb-1"
            style={{ height: `${snap.enemy.displayHeight + 8}px` }}
          >
            <img
              src={assetUrl(snap.enemy.currentSprite)}
              onError={(e) => {
                const target = e.currentTarget
                const fallback = assetUrl(snap.enemy!.fallbackSprite)
                if (target.src !== fallback) {
                  target.src = fallback
                }
              }}
              alt={snap.enemy.name}
              draggable={false}
              className="max-h-full w-auto object-contain"
              style={{
                transform: `translateY(${snap.enemy.burrowDepth * (snap.enemy.displayHeight + 12)}px) scaleX(${
                  snap.enemy.facing !== snap.enemy.defaultFacing ? -1 : 1
                }) rotate(${
                  snap.enemy.aiPhase === 'dig_in'
                    ? 22 * snap.enemy.burrowDepth
                    : snap.enemy.aiPhase === 'dig_out'
                      ? -18 * snap.enemy.burrowDepth
                      : 0
                }deg)`,
                filter:
                  snap.enemy.hitFlash > 0
                    ? 'brightness(2.4) saturate(2) drop-shadow(0 0 18px rgba(230,30,42,0.95))'
                    : `drop-shadow(0 8px 16px ${snap.enemy.primaryColor}55)`,
              }}
            />
          </div>
        </div>
      )}

      {/* ================================================================
          CROSSBOW BOLT PROJECTILES, MUZZLE FLASHES, DUST & RED DAMAGE
         ================================================================ */}
      {snap.bolts.map((bolt) => (
        <div
          key={bolt.id}
          data-crossbow-bolt="true"
          className="pointer-events-none absolute z-40 will-change-transform"
          style={{
            left: `${bolt.x - 28}px`,
            bottom: `${bolt.y}px`,
            width: '56px',
            height: '14px',
            transform: `scaleX(${bolt.facing === 'right' ? -1 : 1})`,
          }}
        >
          <div className="relative flex h-full w-full items-center">
            <div
              className="h-3.5 w-3.5 shrink-0 bg-[#F4F39E]"
              style={{
                clipPath: 'polygon(0% 50%, 100% 0%, 75% 50%, 100% 100%)',
                filter: 'drop-shadow(0 0 6px #1EF232)',
              }}
            />
            <div className="h-1 flex-1 bg-gradient-to-r from-[#1EF232] via-[#F4F39E] to-transparent shadow-[0_0_12px_#1EF232]" />
          </div>
        </div>
      ))}

      {muzzleFlashes.map((flash) => (
        <div
          key={flash.id}
          className="pointer-events-none absolute z-42 h-10 w-10 -translate-x-1/2 translate-y-1/2 rounded-full animate-muzzle-flash"
          style={{
            left: `${flash.x}px`,
            bottom: `${flash.y}px`,
            background:
              'radial-gradient(circle, rgba(244,243,158,0.95) 0%, rgba(30,242,50,0.75) 45%, transparent 72%)',
          }}
        />
      ))}

      {dustPuffs.map((puff) => (
        <div
          key={puff.id}
          className="pointer-events-none absolute z-38 h-9 w-9 -translate-x-1/2 rounded-full animate-dust-puff"
          style={{
            left: `${puff.x}px`,
            bottom: `${puff.y}px`,
            background: `radial-gradient(circle, ${puff.color}cc 0%, transparent 72%)`,
          }}
        />
      ))}

      {damagePopups.map((dmg) => (
        <div
          key={dmg.id}
          data-red-damage={dmg.amount}
          className="pointer-events-none absolute z-45 -translate-x-1/2 animate-damage-float font-display text-lg font-extrabold tracking-[0.06em] whitespace-nowrap"
          style={{
            left: `${dmg.x}px`,
            bottom: `${dmg.y}px`,
            color: '#FF3B47',
            textShadow:
              '0 0 10px rgba(230,30,42,0.9), -1.5px -1.5px 0 #0A0A0A, 1.5px -1.5px 0 #0A0A0A, -1.5px 1.5px 0 #0A0A0A, 1.5px 1.5px 0 #0A0A0A',
          }}
        >
          <span className="mr-1 rounded-xs bg-[#E61E2A] px-1 py-0.5 font-mono text-[9px] text-white">
            RED
          </span>
          -{dmg.amount}
        </div>
      ))}

      {/* ================================================================
          AGENT LAVERNE — 26-FILE RIGGED PAGE DOLL WITH TORSO-LOCKED CLOAK
         ================================================================ */}
      <div
        id="laverne-page-doll"
        data-state={snap.state}
        data-facing={effectiveFacing}
        data-lite-mode={liteMode ? 'true' : 'false'}
        data-dev-admin={isDevOrAdmin ? 'true' : 'false'}
        data-eye-variant={effectiveEye}
        data-mouth-variant={effectiveMouth}
        data-talk-variant={snap.talkVariant}
        data-custom-clip={customFrame && activeClipName ? activeClipName : undefined}
        data-left-arm-z={leftArmZIndex}
        data-right-arm-z={rightArmZIndex}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleLiteTap}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`pointer-events-auto absolute will-change-transform ${
          liteMode
            ? 'cursor-pointer'
            : snap.state === 'DRAG'
              ? 'touch-none cursor-grabbing'
              : 'touch-none cursor-grab'
        }`}
        style={{
          left: `${snap.x}px`,
          bottom: `${FLOOR_OFFSET_Y + snap.y}px`,
          width: `${DOLL_SIZE}px`,
          height: `${DOLL_SIZE}px`,
        }}
      >
        {speech && (
          <div
            id="laverne-speech-bubble"
            className="pointer-events-none absolute bottom-[calc(100%+20px)] left-1/2 z-50 w-[268px] -translate-x-1/2 border-2 border-[#F4F39E] bg-[#0B0D0F]/95 px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.88)]"
          >
            <div className="mb-1 flex items-center justify-between border-b border-[#F4F39E]/25 pb-0.5 font-mono text-[9px] font-bold tracking-[0.14em] uppercase">
              <span
                className={
                  speech.tag.includes('SUPPRESS') || speech.tag.includes('DRAGGED')
                    ? 'text-[#FF5964]'
                    : speech.tag.includes('WORK')
                      ? 'text-[#1EF232]'
                      : 'text-[#F4F39E]'
                }
              >
                {speech.tag}
              </span>
              <span className="text-[#F4F39E]/50">PARASITE E.G.O.</span>
            </div>
            <p className="font-sans text-xs leading-snug font-medium text-[#F5F7FA]">
              {speech.fullText.slice(0, speech.visibleChars)}
              {!speech.done && (
                <span className="ml-0.5 inline-block h-3 w-1.5 animate-terminal-blink bg-[#F4F39E] align-middle" />
              )}
            </p>
            <div className="absolute -bottom-2 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#F4F39E] bg-[#0B0D0F]" />
          </div>
        )}

        {/* Ground contact shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 h-3.5 w-24 -translate-x-1/2 rounded-full bg-black/60 blur-[3px]"
          style={{
            transform: `translateX(-50%) translateY(${snap.y}px) scale(${Math.max(0.35, 1 - snap.y / 360)})`,
            opacity: Math.max(0.15, 0.7 - snap.y / 420),
          }}
        />

        {/* Rigged 20-Slot (26-File) Character Container */}
        <div
          className="relative h-full w-full origin-bottom"
          style={{
            transform: `scaleX(${(effectiveFacing === 'right' ? -1 : 1) * snap.scaleX * danceBodyScaleX}) scaleY(${snap.scaleY * danceBodyScaleY})`,
          }}
        >
          {customFrame ? (
            /* ==============================================================
               LIVE CUSTOM SUPABASE KEYFRAMED CLIP RENDERER
               Supports arbitrary parent overrides, pivots, bezier curves,
               keyframeable z-index swaps, and eye/mouth sprite swaps!
               ============================================================== */
            <>
              {effectiveRigParts.map((part) => {
                const world = fk[part.id]
                const isCalibratorFocus = effectiveCalibratorOpen && selectedPartId === part.id
                const effectiveZ = customFrame.zOverrides[part.id] ?? part.zIndex
                let filename = part.filename
                if (part.id === 'eyes') {
                  filename = LAVERNE_EYE_FILES[effectiveEye]
                } else if (part.id === 'mouth') {
                  filename = LAVERNE_MOUTH_FILES[effectiveMouth]
                }
                return (
                  <img
                    key={`custom-${part.id}`}
                    src={assetUrl(`/assets/laverne/${filename}`)}
                    alt=""
                    draggable={false}
                    data-rig-part={part.id}
                    className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain will-change-transform"
                    style={{
                      zIndex: effectiveZ,
                      transformOrigin: '0 0',
                      transform: world.matrixCss,
                      filter: isCalibratorFocus
                        ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                        : undefined,
                    }}
                  />
                )
              })}
            </>
          ) : (
            <>
              {/* ==============================================================
                  STRICTLY NESTED DOM ARM L HIERARCHY:
                  Torso -> Upper Arm L -> Lower Arm L -> Hand L (+ Work Note)
                  Lifts above Head (zIndex 21) during Talk 1 Thinking Pose; stays behind torso in DANCE.
                 ============================================================== */}
          <div
            data-arm-group="left"
            className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
            style={{
              zIndex: leftArmZIndex,
              transformOrigin: '0 0',
              transform: fk.torso.matrixCss,
            }}
          >
            <div
              data-bone-node="upper_arm_l"
              className="pointer-events-none absolute top-0 left-0 h-full w-full"
              style={{
                transformOrigin: '0 0',
                transform: localBoneMatrixCss(upperArmLPart, pose.upper_arm_l, DISPLAY_SCALE),
              }}
            >
              <img
                src={assetUrl(`/assets/laverne/${upperArmLPart.filename}`)}
                alt=""
                draggable={false}
                data-rig-part="upper_arm_l"
                className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                style={{
                  zIndex: 1,
                  filter:
                    effectiveCalibratorOpen && selectedPartId === 'upper_arm_l'
                      ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                      : undefined,
                }}
              />
              <div
                data-bone-node="lower_arm_l"
                className="pointer-events-none absolute top-0 left-0 h-full w-full"
                style={{
                  zIndex: 2,
                  transformOrigin: '0 0',
                  transform: localBoneMatrixCss(lowerArmLPart, pose.lower_arm_l, DISPLAY_SCALE),
                }}
              >
                {/* Hand L nested strictly inside Lower Arm L */}
                <div
                  data-bone-node="hand_l"
                  className="pointer-events-none absolute top-0 left-0 h-full w-full"
                  style={{
                    zIndex: 1,
                    transformOrigin: '0 0',
                    transform: localBoneMatrixCss(handLPart, pose.hand_l, DISPLAY_SCALE),
                  }}
                >
                  <img
                    src={assetUrl(`/assets/laverne/${handLPart.filename}`)}
                    alt=""
                    draggable={false}
                    data-rig-part="hand_l"
                    className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                    style={{
                      zIndex: 2,
                      filter:
                        effectiveCalibratorOpen && selectedPartId === 'hand_l'
                          ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                          : undefined,
                    }}
                  />
                </div>
                {/* Sleeve cuff (05_lower_arm_l) overlaps wrist cleanly */}
                <img
                  src={assetUrl(`/assets/laverne/${lowerArmLPart.filename}`)}
                  alt=""
                  draggable={false}
                  data-rig-part="lower_arm_l"
                  className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                  style={{
                    zIndex: 3,
                    filter:
                      effectiveCalibratorOpen && selectedPartId === 'lower_arm_l'
                        ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                        : undefined,
                  }}
                />
                {/* File Note / Clipboard rendered ABOVE Arm L (zIndex: 5 > upper/lower/hand L), synced with Hand L bone */}
                {snap.state === 'WORK' && (
                  <div
                    data-work-prop-bone="hand_l"
                    className="pointer-events-none absolute top-0 left-0 h-full w-full"
                    style={{
                      zIndex: 5,
                      transformOrigin: '0 0',
                      transform: localBoneMatrixCss(handLPart, pose.hand_l, DISPLAY_SCALE),
                    }}
                  >
                    <img
                      id="laverne-work-note-prop"
                      src={assetUrl(LOBCORP_ASSETS.ui.workNote)}
                      alt="Employee Work Clipboard"
                      draggable={false}
                      className="pointer-events-none absolute object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]"
                      style={{
                        left: '38px',
                        top: '96px',
                        width: '56px',
                        height: '48px',
                        transform: 'rotate(-16deg)',
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ==============================================================
              TORSO LOCAL TRANSFORM GROUP:
              Strictly nests 10_torso.png + 11_cloak_l.png + 12_cloak_r.png
              inside Torso's exact local bone matrix (ZERO cloak detachment!)
             ============================================================== */}
          <div
            data-torso-group="true"
            className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
            style={{
              zIndex: torsoPart.zIndex,
              transformOrigin: '0 0',
              transform: fk.torso.matrixCss,
            }}
          >
            <img
              src={assetUrl(`/assets/laverne/${torsoPart.filename}`)}
              alt=""
              draggable={false}
              data-rig-part="torso"
              className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
              style={{
                zIndex: 1,
                filter:
                  effectiveCalibratorOpen && selectedPartId === 'torso'
                    ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                    : undefined,
              }}
            />
            {([cloakLPart, cloakRPart] as const).map((cloakPart, idx) => {
              const softId = cloakPart.id as SoftMeshSpec['id']
              const isFocus = effectiveCalibratorOpen && selectedPartId === cloakPart.id
              return (
                <canvas
                  key={cloakPart.id}
                  ref={(el) => {
                    softCanvasRefs.current[softId] = el
                  }}
                  width={canvasPixelSize}
                  height={canvasPixelSize}
                  data-rig-part={cloakPart.id}
                  data-soft-mesh="true"
                  data-torso-child="true"
                  className="pointer-events-none absolute top-0 left-0 h-full w-full"
                  style={{
                    zIndex: 2 + idx,
                    transform:
                      cloakPart.x !== 0 || cloakPart.y !== 0
                        ? `translate(${(cloakPart.x * DISPLAY_SCALE).toFixed(2)}px, ${(cloakPart.y * DISPLAY_SCALE).toFixed(2)}px)`
                        : undefined,
                    filter: isFocus ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))' : undefined,
                  }}
                />
              )
            })}
          </div>

          {/* ==============================================================
              STRICTLY NESTED DOM ARM R HIERARCHY:
              Torso -> Upper Arm R -> Lower Arm R -> Hand R (+ Work Pen behind Hand R)
              Renders ABOVE 20_front_hair.png (zIndex 22) during BongBong Dance Pose B!
             ============================================================== */}
          <div
            data-arm-group="right"
            className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
            style={{
              zIndex: rightArmZIndex,
              transformOrigin: '0 0',
              transform: fk.torso.matrixCss,
            }}
          >
            <div
              data-bone-node="upper_arm_r"
              className="pointer-events-none absolute top-0 left-0 h-full w-full"
              style={{
                transformOrigin: '0 0',
                transform: localBoneMatrixCss(upperArmRPart, pose.upper_arm_r, DISPLAY_SCALE),
              }}
            >
              <img
                src={assetUrl(`/assets/laverne/${upperArmRPart.filename}`)}
                alt=""
                draggable={false}
                data-rig-part="upper_arm_r"
                className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                style={{
                  zIndex: 1,
                  filter:
                    effectiveCalibratorOpen && selectedPartId === 'upper_arm_r'
                      ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                      : undefined,
                }}
              />
              <div
                data-bone-node="lower_arm_r"
                className="pointer-events-none absolute top-0 left-0 h-full w-full"
                style={{
                  zIndex: 2,
                  transformOrigin: '0 0',
                  transform: localBoneMatrixCss(lowerArmRPart, pose.lower_arm_r, DISPLAY_SCALE),
                }}
              >
                {/* Hand R nested strictly inside Lower Arm R (with Work Pen behind Hand R) */}
                <div
                  data-bone-node="hand_r"
                  data-work-prop-bone={snap.state === 'WORK' ? 'hand_r' : undefined}
                  className="pointer-events-none absolute top-0 left-0 h-full w-full"
                  style={{
                    zIndex: 1,
                    transformOrigin: '0 0',
                    transform: localBoneMatrixCss(handRPart, pose.hand_r, DISPLAY_SCALE),
                  }}
                >
                  {snap.state === 'WORK' && (
                    <img
                      id="laverne-work-pen-prop"
                      src={assetUrl(LOBCORP_ASSETS.ui.workPen)}
                      alt="Employee Work Pen"
                      draggable={false}
                      className="pointer-events-none absolute object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]"
                      style={{
                        zIndex: 1,
                        left: '96px',
                        top: '126px',
                        width: '28px',
                        height: '22px',
                        transform: `translate(${Math.sin(snap.timeSec * 15.5) * 3}px, ${Math.cos(snap.timeSec * 15.5) * 2}px) rotate(${-6 + Math.sin(snap.timeSec * 15.5) * 10}deg)`,
                      }}
                    />
                  )}
                  <img
                    src={assetUrl(`/assets/laverne/${handRPart.filename}`)}
                    alt=""
                    draggable={false}
                    data-rig-part="hand_r"
                    className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                    style={{
                      zIndex: 2,
                      filter:
                        effectiveCalibratorOpen && selectedPartId === 'hand_r'
                          ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                          : undefined,
                    }}
                  />
                </div>
                {/* Sleeve cuff (19_lower_arm_r) overlaps wrist cleanly */}
                <img
                  src={assetUrl(`/assets/laverne/${lowerArmRPart.filename}`)}
                  alt=""
                  draggable={false}
                  data-rig-part="lower_arm_r"
                  className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain"
                  style={{
                    zIndex: 3,
                    filter:
                      effectiveCalibratorOpen && selectedPartId === 'lower_arm_r'
                        ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                        : undefined,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Remaining 11 rig layers (weapon, legs, head/face, back_hair, front_hair) */}
          {otherParts.map((part) => {
            const world = fk[part.id]
            const isCalibratorFocus = effectiveCalibratorOpen && selectedPartId === part.id

            let effectiveZ = part.zIndex
            if (part.id === 'weapon' && weaponInFront) {
              effectiveZ = Math.max(25, part.zIndex)
            }

            if (SOFT_MESH_SET.has(part.id)) {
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
                  data-soft-mesh="true"
                  className="pointer-events-none absolute top-0 left-0 h-full w-full will-change-transform"
                  style={{
                    zIndex: effectiveZ,
                    transformOrigin: '0 0',
                    transform: world.matrixCss,
                    filter: isCalibratorFocus
                      ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                      : undefined,
                  }}
                />
              )
            }

            let filename = part.filename
            if (part.id === 'eyes') {
              filename = LAVERNE_EYE_FILES[snap.eye]
            } else if (part.id === 'mouth') {
              filename = LAVERNE_MOUTH_FILES[effectiveMouth]
            }

            return (
              <img
                key={part.id}
                src={assetUrl(`/assets/laverne/${filename}`)}
                alt=""
                draggable={false}
                data-rig-part={part.id}
                className="pointer-events-none absolute top-0 left-0 h-full w-full object-contain will-change-transform"
                style={{
                  zIndex: effectiveZ,
                  transformOrigin: '0 0',
                  transform: world.matrixCss,
                  filter: isCalibratorFocus
                    ? 'drop-shadow(0 0 6px rgba(30, 242, 50, 0.95))'
                    : undefined,
                }}
              />
            )
          })}
            </>
          )}

          {/* LIVE SPINE 2D BONE SKELETON OVERLAY (Dev/Admin desktop Rig Editor only) */}
          {effectiveCalibratorOpen && showBoneOverlay && (
            <svg
              id="laverne-bone-skeleton-overlay"
              viewBox={`0 0 ${DOLL_SIZE} ${DOLL_SIZE}`}
              className="pointer-events-none absolute inset-0 z-50 h-full w-full overflow-visible"
            >
              {effectiveRigParts.map((part) => {
                if (!part.parent) return null
                const childBone = fk[part.id]
                const parentBone = fk[part.parent]
                if (!childBone || !parentBone) return null
                const isSelected = part.id === selectedPartId
                return (
                  <line
                    key={`bone-${part.id}`}
                    x1={parentBone.pivotScreenX}
                    y1={parentBone.pivotScreenY}
                    x2={childBone.pivotScreenX}
                    y2={childBone.pivotScreenY}
                    stroke={isSelected ? '#1EF232' : 'rgba(244, 243, 158, 0.85)'}
                    strokeWidth={isSelected ? 2.4 : 1.4}
                    strokeDasharray={SOFT_MESH_SET.has(part.id) ? '3 2' : undefined}
                  />
                )
              })}

              {rigParts.map((part) => {
                const bone = fk[part.id]
                if (!bone) return null
                const isSelected = part.id === selectedPartId
                return (
                  <circle
                    key={`joint-${part.id}`}
                    cx={bone.pivotScreenX}
                    cy={bone.pivotScreenY}
                    r={isSelected ? 4.5 : 2.6}
                    fill={
                      isSelected
                        ? '#1EF232'
                        : part.parent === null
                          ? '#FF3B47'
                          : SOFT_MESH_SET.has(part.id)
                            ? '#38D9FF'
                            : '#F4F39E'
                    }
                    stroke="#0A0A0A"
                    strokeWidth={1.2}
                  />
                )
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Discreet Dev/Admin [RIG] Button (strictly localhost or authenticated Supabase admin ONLY) */}
      {!liteMode && isDevOrAdmin && (
        <button
          id="localhost-rig-toggle-btn"
          type="button"
          onClick={() => setCalibratorOpen((prev) => !prev)}
          title="Open Laverne Rig & Spine Mesh Editor (Alt + Shift + C)"
          className={`pointer-events-auto fixed bottom-2 left-2 z-45 cursor-pointer border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-colors ${
            effectiveCalibratorOpen
              ? 'border-[#1EF232] bg-[#1EF232] text-[#0A0A0A]'
              : 'border-[#F4F39E]/35 bg-[#0A0A0A]/80 text-[#F4F39E]/75 hover:border-[#F4F39E] hover:text-[#F4F39E]'
          }`}
        >
          [RIG]
        </button>
      )}

      {/* Hidden Developer Rig & Spine Mesh Calibrator Drawer (Desktop PC ONLY) */}
      {effectiveCalibratorOpen && (
        <LaverneRigCalibrator
          parts={rigParts}
          softMeshSpecs={softMeshSpecs}
          selectedPartId={selectedPartId}
          selectedMeshId={selectedMeshId}
          forcedState={forcedState}
          showBoneOverlay={showBoneOverlay}
          showMeshOverlay={showMeshOverlay}
          onSelectPart={setSelectedPartId}
          onSelectMesh={setSelectedMeshId}
          onUpdatePart={(id, patch) => {
            setRigParts((prev) =>
              prev.map((part) => (part.id === id ? { ...part, ...patch } : part)),
            )
          }}
          onUpdateMesh={(id, patch) => {
            setSoftMeshSpecs((prev) => ({
              ...prev,
              [id]: { ...prev[id], ...patch },
            }))
          }}
          onResetPart={(id) => {
            const def = DEFAULT_LAVERNE_RIG.find((p) => p.id === id)
            if (!def) return
            setRigParts((prev) => prev.map((part) => (part.id === id ? { ...def } : part)))
          }}
          onResetMesh={(id) => {
            setSoftMeshSpecs((prev) => ({
              ...prev,
              [id]: { ...SOFT_MESH_SPECS[id], bbox: { ...SOFT_MESH_SPECS[id].bbox } },
            }))
          }}
          onResetAll={() => {
            setRigParts(DEFAULT_LAVERNE_RIG.map((p) => ({ ...p })))
            setSoftMeshSpecs(cloneDefaultMeshSpecs())
          }}
          onSetForcedState={(next) => {
            setForcedState(next)
            if (next === 'TALK') {
              const line = pickRandom(portfolioData.laverneDialogues.idleClick)
              speakLine('CALIBRATOR // TALK', line, 5.5)
            } else if (next === 'WORK') {
              const line = pickRandom(portfolioData.laverneDialogues.work)
              speakLine('CALIBRATOR // WORK', line, 5.5)
            } else if (next === 'DANCE') {
              setSpeech(null)
            } else if (next === 'ATTACK') {
              const line = pickRandom(portfolioData.laverneDialogues.suppress)
              speakLine('CALIBRATOR // HIGH AIM', line, 5.5)
            } else if (next === 'DRAG') {
              const line = pickRandom(portfolioData.laverneDialogues.dragged)
              speakLine('CALIBRATOR // DRAG', line, 5.5)
            }
          }}
          onToggleBoneOverlay={() => setShowBoneOverlay((prev) => !prev)}
          onToggleMeshOverlay={() => setShowMeshOverlay((prev) => !prev)}
          onTriggerWindGust={() => {
            simRef.current.windGustX = (Math.random() > 0.5 ? 1 : -1) * 58
            simRef.current.flipImpulse = (Math.random() > 0.5 ? 1 : -1) * 18
            playSfx('ordealWarp')
          }}
          onClose={() => setCalibratorOpen(false)}
        />
      )}
    </div>
  )
}
