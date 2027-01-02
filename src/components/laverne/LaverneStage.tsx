import { useCallback, useEffect, useRef, useState } from 'react'
import { useFacility } from '../../context/useFacility'
import {
  DAWN_ORDEALS,
  DEFAULT_LAVERNE_RIG,
  charToMouthVariant,
  type DawnOrdealType,
  type LaverneBrowVariant,
  type LaverneEyeVariant,
  type LaverneMouthVariant,
  type LavernePartId,
  type LaverneState,
  type LaverneTalkVariant,
  type WeaponCombatPhase,
} from '../../data/laverneRig'
import {
  evaluateAnimationClip,
  hasCustomClipContent,
  type LaverneClipName,
} from '../../lib/laverneAnimator'
import { assetUrl } from '../../utils/assetUrl'
import { extractAnimaleseContext } from '../../utils/soundEngine'
import { LaverneRigView } from './LaverneRigView'
import {
  DEFAULT_SOFT_MESH_DRIVE,
  computeLavernePose,
  type SoftMeshPhysicsDrive,
} from './lavernePoseEngine'

const DOLL_SIZE = 196
const FLOOR_OFFSET_Y = -10 // aligns feet (y=508/540) flush with bottom edge
const GRAVITY_PX_S2 = 2250
const DRAG_THRESHOLD_PX = 6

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
  brows: LaverneBrowVariant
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

interface LaverneStageProps {
  /** True on iPad / landscape tablets >= 768px: disables drag-and-drop */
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
  if (state === 'PANIC_IDLE') return 'panic_idle'
  if (state === 'PANIC_WALK') return 'panic_walk'
  if (state === 'PANIC_RUN') return 'panic_run'
  if (state === 'DEATH') return 'death'
  if (state === 'TALK') return talkVariant === 1 ? 'talk1' : 'talk2'
  return null
}

/**
 * Interactive 31-File Rigged Page Doll (Agent Laverne) + Randomized 4 Dawn Ordeals.
 *
 * - Clean game-authentic doll with zero floating buttons, debug boxes, or public rig overlays.
 * - All rig setup & animation editing lives exclusively inside `/admin` -> `7. ANIMATOR`.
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

  const rigParts = DEFAULT_LAVERNE_RIG
  const [isHovered, setIsHovered] = useState(false)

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
    brows: 'normal',
    eye: 'open',
    enemy: null,
    bolts: [],
  }))

  // Shared physics drive ref forwarded at 60fps into shared LaverneRigView Verlet meshes
  const softMeshDriveRef = useRef<SoftMeshPhysicsDrive>({ ...DEFAULT_SOFT_MESH_DRIVE })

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
    panicHoldUntil: 0,
    panicSubState: 'PANIC_IDLE' as 'PANIC_IDLE' | 'PANIC_WALK' | 'PANIC_RUN',
    panicSubTimer: 0,
    panicTargetX: 360,
    deathHoldUntil: 0,
    wasDead: false,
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

  const isHoveredRef = useRef<boolean>(isHovered)
  const activeDialogueOpenRef = useRef<boolean>(Boolean(activeDialogue))
  const playSfxRef = useRef(playSfx)
  const suppressOrdealRef = useRef(suppressOrdeal)
  const speechIdRef = useRef(1)
  const lastWorkStartedRef = useRef<number>(0)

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
        if (
          ch &&
          /[A-Za-z0-9\u00C0-\u024F\u0E00-\u0E7F]/.test(ch) &&
          nextChars % 2 === 1
        ) {
          playSfxRef.current('laverneVoice', extractAnimaleseContext(prev.fullText, nextChars - 1))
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

    if (laverneCommand.action === 'panic') {
      if (sim.state === 'DEATH' && nowSec < sim.deathHoldUntil) return
      sim.danceHoldUntil = 0
      sim.workHoldUntil = 0
      sim.isDragging = false
      sim.state = 'PANIC_IDLE'
      sim.panicSubState = 'PANIC_IDLE'
      sim.panicSubTimer = 1.5
      sim.panicHoldUntil = nowSec + 8.0
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      sim.panicTargetX =
        sim.x < vw * 0.5 ? clamp(vw - 260, 180, vw - 140) : clamp(120, 60, vw - 260)
      const panicLines = [
        "MY HEAD— DON'T PRESS THAT BUTTON AGAIN!!",
        'SP CRITICAL!! GET THAT SOUND OUT OF MY HEAD!!',
        'WHO TOUCHED O-05-47?! MY EARS ARE RINGING!!',
      ]
      const line = pickRandom(panicLines, sim.lastLine)
      const timer = window.setTimeout(() => {
        speakLine('PANIC // SP 0', line, 4.4)
      }, 0)
      return () => window.clearTimeout(timer)
    }

    if (laverneCommand.action === 'death') {
      sim.danceHoldUntil = 0
      sim.workHoldUntil = 0
      sim.panicHoldUntil = 0
      sim.talkHoldUntil = 0
      sim.isDragging = false
      sim.weaponPhase = 'holstered'
      sim.weaponDrawT = 0
      sim.state = 'DEATH'
      sim.deathHoldUntil = nowSec + 10.0
      sim.wasDead = true
      const nowMs = performance.now()
      const dmgId = `dtm-death-${nowMs}`
      const timer = window.setTimeout(() => {
        setSpeech(null)
        setMouth('dead')
        setDamagePopups((prev) => [
          ...prev.slice(-4),
          {
            id: dmgId,
            x: sim.x + DOLL_SIZE * 0.5,
            y: 120 + sim.y,
            amount: 999,
            createdAt: nowMs,
          },
        ])
        setDustPuffs((prev) => [
          ...prev.slice(-8),
          {
            id: `${dmgId}-blood`,
            x: sim.x + DOLL_SIZE * 0.5,
            y: 44 + sim.y,
            color: '#E61E2A',
            createdAt: nowMs,
          },
        ])
      }, 0)
      return () => window.clearTimeout(timer)
    }

    if (laverneCommand.action === 'talk') {
      if (sim.state === 'DEATH' && nowSec < sim.deathHoldUntil) return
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
      if (sim.state === 'DEATH' && nowSec < sim.deathHoldUntil) return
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
      const livingEnemy = sim.enemy && !sim.enemy.dead ? sim.enemy : null

      if (timeSec < sim.deathHoldUntil) {
        sim.state = 'DEATH'
        sim.isDragging = false
        sim.weaponPhase = 'holstered'
        sim.weaponDrawT = 0
      } else if (sim.wasDead) {
        // Dramatically pop back up onto her feet with a groggy recovery line
        sim.wasDead = false
        sim.state = 'IDLE'
        sim.aiTimer = 3.2
        sim.vy = 260
        sim.squashX = 0.88
        sim.squashY = 1.15
        playSfxRef.current('bounce')
        const reviveLines = [
          "...Ugh... my head... did someone press the red button again?",
          "I'm alive?! ...Barely. Never touching O-05-47 again.",
          "*cough* ...Okay, whoever pressed that button owes me a drink.",
        ]
        speakLine('AGENT LAVERNE', pickRandom(reviveLines, sim.lastLine), 4.6)
      } else if (sim.isDragging) {
        sim.state = 'DRAG'
        sim.weaponPhase = 'holstered'
        sim.weaponDrawT = 0
      } else if (timeSec < sim.panicHoldUntil) {
        sim.weaponPhase = 'holstered'
        sim.weaponDrawT = 0
        sim.panicSubTimer -= dt
        if (sim.panicSubTimer <= 0) {
          // Cycle PANIC_IDLE (violent tremble) -> PANIC_RUN (frantic head-clutching sprint) -> PANIC_WALK (slumped shuffle)
          if (sim.panicSubState === 'PANIC_IDLE') {
            sim.panicSubState = 'PANIC_RUN'
            sim.panicSubTimer = 2.6
            sim.panicTargetX =
              sim.x < (minX + maxX) * 0.5 ? maxX - 30 : minX + 30
          } else if (sim.panicSubState === 'PANIC_RUN') {
            sim.panicSubState = 'PANIC_WALK'
            sim.panicSubTimer = 2.4
            sim.panicTargetX =
              sim.x < (minX + maxX) * 0.5
                ? clamp(sim.x + 220, minX, maxX)
                : clamp(sim.x - 220, minX, maxX)
          } else {
            sim.panicSubState = 'PANIC_IDLE'
            sim.panicSubTimer = 1.6
          }
        }
        sim.state = sim.panicSubState
        if (sim.panicSubState === 'PANIC_RUN') {
          const dx = sim.panicTargetX - sim.x
          if (Math.abs(dx) < 28) {
            sim.panicTargetX = sim.x < (minX + maxX) * 0.5 ? maxX - 24 : minX + 24
          } else {
            const nextFacing = dx < 0 ? 'left' : 'right'
            if (sim.facing !== nextFacing) {
              sim.facing = nextFacing
              sim.flipImpulse = nextFacing === 'right' ? 18 : -18
            }
            sim.x = clamp(sim.x + Math.sign(dx) * 215 * dt, minX, maxX)
          }
        } else if (sim.panicSubState === 'PANIC_WALK') {
          const dx = sim.panicTargetX - sim.x
          if (Math.abs(dx) >= 12) {
            const nextFacing = dx < 0 ? 'left' : 'right'
            if (sim.facing !== nextFacing) {
              sim.facing = nextFacing
              sim.flipImpulse = nextFacing === 'right' ? 10 : -10
            }
            sim.x = clamp(sim.x + Math.sign(dx) * 46 * dt, minX, maxX)
          }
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

      // 8. Forward live physics inertia into shared LaverneRigView Verlet soft-mesh driver
      const rawVx = (sim.x - sim.prevX) / dt
      const rawVy = (sim.y - sim.prevY) / dt
      sim.prevX = sim.x
      sim.prevY = sim.y
      sim.vxSmooth += (rawVx - sim.vxSmooth) * Math.min(1, dt * 14)

      const dropFactor =
        !sim.isDragging && sim.y > 4 && sim.vy < -35 ? clamp(-sim.vy / 620, 0, 1) : 0

      softMeshDriveRef.current = {
        vxSmooth: sim.vxSmooth,
        rawVy,
        pendulumDeg: sim.pendulumDeg,
        flipImpulse: sim.flipImpulse,
        windGustX: sim.windGustX,
        dropFactor,
        recoilAmount: sim.recoilAmount,
        facing: sim.facing,
        state: sim.state,
      }

      // 9. Commit React visual snapshot smoothly (~55-60fps)
      // - DEATH: 15_eyes_dead.png + 14_brows_panic.png + 16_mouth_dead.png
      // - PANIC_IDLE / PANIC_WALK / PANIC_RUN: 15_eyes_panic.png + 14_brows_panic.png + 16_mouth_panic.png
      // - DANCE: closed eyes (15_eyes_closed.png)
      // - ATTACK / drawn crossbow / Talk 1 (Thinking Pose): battle eyes (15_eyes_battle.png)
      // - Default: open eyes with natural periodic blinks
      const isPanicState =
        sim.state === 'PANIC_IDLE' || sim.state === 'PANIC_WALK' || sim.state === 'PANIC_RUN'
      const isBattleMode = sim.state === 'ATTACK' || sim.weaponPhase !== 'holstered'
      const isThinkingTalk = sim.state === 'TALK' && sim.talkVariant === 1
      const browsVariant: LaverneBrowVariant =
        sim.state === 'DEATH' || isPanicState ? 'panic' : 'normal'
      const eyeVariant: LaverneEyeVariant =
        sim.state === 'DEATH'
          ? 'dead'
          : isPanicState
            ? 'panic'
            : sim.state === 'DANCE'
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
          brows: browsVariant,
          eye: eyeVariant,
          enemy: sim.enemy ? { ...sim.enemy } : null,
          bolts: sim.bolts.map((b) => ({ ...b })),
        })
      }

      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [speakLine])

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

  // Revive Laverne early when clicking her collapsed body on the floor
  const reviveFromDeath = () => {
    const sim = simRef.current
    if (sim.state !== 'DEATH') return
    sim.deathHoldUntil = 0
  }

  // Pointer handlers: Desktop gets Drag & Drop + Tap; Tablet Lite Mode gets pure Tap-to-Talk (zero scroll hijack!)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (liteMode) {
      // Tablet Lite Mode: never capture pointer or hijack scrolling — tap handled cleanly on click!
      return
    }
    if (e.button !== 0) return
    const sim = simRef.current
    if (sim.state === 'DEATH') {
      reviveFromDeath()
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)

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
    if (sim.state === 'DEATH') {
      reviveFromDeath()
      return
    }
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

  // Compute current pose & exact zOverrides (custom Supabase clip OR live procedural fallback)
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
        stateElapsedMs: snap.stateElapsedMs,
      })

  const effectiveRigParts = customFrame ? customFrame.parts : rigParts
  const weaponInFront = snap.weaponDrawT >= 0.45

  const isPanicView =
    snap.state === 'PANIC_IDLE' || snap.state === 'PANIC_WALK' || snap.state === 'PANIC_RUN'
  const isBattleFace = snap.state === 'ATTACK' || snap.weaponPhase !== 'holstered'
  const effectiveBrows: LaverneBrowVariant = customFrame?.brows ?? snap.brows
  const effectiveEye: LaverneEyeVariant = customFrame?.eye ?? snap.eye
  const effectiveMouth: LaverneMouthVariant =
    customFrame?.mouth ??
    (snap.state === 'DEATH'
      ? 'dead'
      : isPanicView
        ? 'panic'
        : isBattleFace && (mouth === 'closed' || snap.recoilAmount > 0.15)
          ? 'battle'
          : mouth)

  // Procedural z-index overrides matching evaluateFrontPagePose 1-to-1
  const leftArmZIndex =
    snap.state === 'TALK' && snap.talkVariant === 1
      ? 21
      : snap.state === 'WORK'
        ? 14
        : 3
  const rightArmZIndex = snap.state === 'DANCE' ? 22 : snap.state === 'PANIC_RUN' ? 21 : 17

  const proceduralZOverrides: Partial<Record<LavernePartId, number>> = {}
  if (snap.state === 'TALK' && snap.talkVariant === 1) {
    proceduralZOverrides.upper_arm_l = 21
    proceduralZOverrides.hand_l = 21
    proceduralZOverrides.lower_arm_l = 21
  } else if (snap.state === 'WORK') {
    proceduralZOverrides.upper_arm_l = 14
    proceduralZOverrides.hand_l = 14
    proceduralZOverrides.lower_arm_l = 14
  }
  if (snap.state === 'DANCE') {
    proceduralZOverrides.upper_arm_r = 22
    proceduralZOverrides.hand_r = 22
    proceduralZOverrides.lower_arm_r = 22
  } else if (snap.state === 'PANIC_RUN') {
    proceduralZOverrides.upper_arm_r = 21
    proceduralZOverrides.hand_r = 21
    proceduralZOverrides.lower_arm_r = 21
  }
  if (weaponInFront) {
    // Strictly in front of Torso/Cloak/Arm L and strictly BEHIND Head & Arm R (`17`–`19`) (matches IMG_1176!)
    proceduralZOverrides.weapon = 12
  }

  const effectiveZOverrides = customFrame ? customFrame.zOverrides : proceduralZOverrides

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
        data-eye-variant={effectiveEye}
        data-mouth-variant={effectiveMouth}
        data-brows-variant={effectiveBrows}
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
          snap.state === 'DEATH'
            ? 'cursor-pointer'
            : liteMode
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
            className={`pointer-events-none absolute left-1/2 z-50 w-[268px] -translate-x-1/2 border-2 border-[#F4F39E] bg-[#0B0D0F]/95 px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.88)] ${
              isPanicView ? 'bottom-[calc(100%+36px)]' : 'bottom-[calc(100%+20px)]'
            }`}
          >
            <div className="mb-1 flex items-center justify-between border-b border-[#F4F39E]/25 pb-0.5 font-mono text-[9px] font-bold tracking-[0.14em] uppercase">
              <span
                className={
                  speech.tag.includes('SUPPRESS') ||
                  speech.tag.includes('DRAGGED') ||
                  speech.tag.includes('PANIC')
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

        {/* Lobotomy Corp PANIC (Event 1) & AGENT DECEASED (Event 2) status badges */}
        {isPanicView && (
          <div
            id="laverne-panic-badge"
            className="pointer-events-none absolute -top-7 left-1/2 z-48 -translate-x-1/2 animate-pulse border border-[#FF5964] bg-[#220609]/95 px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-[0.16em] whitespace-nowrap text-[#FF5964] uppercase shadow-[0_0_14px_rgba(230,30,42,0.7)]"
          >
            PANIC // SP 0
          </div>
        )}

        {snap.state === 'DEATH' && (
          <div
            id="laverne-death-badge"
            className="pointer-events-none absolute top-14 left-1/2 z-48 flex -translate-x-1/2 flex-col items-center gap-0.5"
          >
            <span className="border-2 border-[#E61E2A] bg-[#0B0405]/95 px-2.5 py-0.5 font-display text-xs font-extrabold tracking-[0.18em] whitespace-nowrap text-[#FF3B47] uppercase shadow-[0_0_18px_rgba(230,30,42,0.8)]">
              AGENT DECEASED
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] whitespace-nowrap text-[#F4F39E]/80 uppercase">
              CLICK TO REVIVE
            </span>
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

        {/* Shared 31-File Rigged Character Renderer (identical to /admin -> 7. ANIMATOR) */}
        <div
          className="h-full w-full transition-[filter] duration-300"
          style={{
            filter:
              snap.state === 'DEATH'
                ? 'saturate(0.55) brightness(0.86) drop-shadow(0 0 10px rgba(230,30,42,0.55))'
                : isPanicView
                  ? 'drop-shadow(0 0 10px rgba(230,30,42,0.6))'
                  : 'none',
          }}
        >
          <LaverneRigView
            size={DOLL_SIZE}
            parts={effectiveRigParts}
            pose={pose}
            zOverrides={effectiveZOverrides}
            brows={effectiveBrows}
            eye={effectiveEye}
            mouth={effectiveMouth}
            facingRight={effectiveFacing === 'right'}
            bodyScaleX={snap.scaleX * danceBodyScaleX}
            bodyScaleY={snap.scaleY * danceBodyScaleY}
            workPropsVisible={snap.state === 'WORK'}
            timeSec={snap.timeSec}
            enableSoftMesh={true}
            softMeshDriveRef={softMeshDriveRef}
          />
        </div>
      </div>
    </div>
  )
}
