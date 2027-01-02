import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  getAngelaBriefingLines,
  getWelcomeBriefingLines,
} from '../data/dialogues'
import {
  DAWN_ORDEALS,
  DAWN_ORDEAL_TYPES,
  type DawnOrdealType,
} from '../data/laverneRig'
import { PORTFOLIO_DATA, type DepartmentId, type PortfolioDataset } from '../data/portfolioData'
import { useDeviceState } from '../hooks/useDeviceState'
import { fetchLaverneAnimations, type LaverneAnimationMap } from '../lib/laverneAnimator'
import { fetchLivePortfolioDataset } from '../lib/supabasePortfolio'
import {
  DEFAULT_MASTER_VOLUME,
  soundEngine,
  type BgmTrackId,
  type VoiceSyllableContext,
} from '../utils/soundEngine'
import {
  FacilityContext,
  type ActiveDialogue,
  type ActiveOrdeal,
  type ActiveWorkEvent,
  type DontTouchMePhase,
  type FacilityContextValue,
  type FacilityPhase,
  type LaverneCommand,
  type LaverneRemoteAction,
  type SfxKind,
} from './facilityContextStore'

const ALL_DEPARTMENT_IDS: readonly DepartmentId[] = [
  'control',
  'information',
  'safety',
  'training',
  'central',
  'welfare',
  'disciplinary',
  'record',
  'extraction',
]

function pickRandomDepartment(exclude?: DepartmentId): DepartmentId {
  const pool = exclude
    ? ALL_DEPARTMENT_IDS.filter((id) => id !== exclude)
    : ALL_DEPARTMENT_IDS
  return pool[Math.floor(Math.random() * pool.length)] ?? 'information'
}

const STORAGE_KEYS = {
  soundMuted: 'aki-lobcorp-sound-muted',
  masterVolume: 'aki-lobcorp-user-master-volume',
  instantView: 'aki-lobcorp-instant-view',
  plainMode: 'aki-lobcorp-plain-mode',
  showSprite: 'aki-lobcorp-show-sprite',
  welcomeSeen: 'aki-lobcorp-welcome-seen',
} as const

/** Dramatic cutscene flash clears after 2.65s while First Warning keeps playing */
const ORDEAL_BANNER_MS = 2650
/** Safety fallback auto-suppress timeout (on PC, Laverne actively fights and suppresses Ordeal enemies faster) */
const ORDEAL_AUTO_SUPPRESS_MS = 30000
/** Brief emerald "ORDEAL SUPPRESSED" banner flash duration while fading back to Neutral 01 */
const ORDEAL_SUPPRESSED_TOAST_MS = 2600

function readStoredBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === 'true') return true
    if (raw === 'false') return false
    return fallback
  } catch {
    return fallback
  }
}

function readStoredVolumeOverride(key: string): number | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return null
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return null
    return Math.max(0, Math.min(1, parsed))
  } catch {
    return null
  }
}

function hasSeenWelcomeThisSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(STORAGE_KEYS.welcomeSeen) === 'true'
  } catch {
    return false
  }
}

function markWelcomeSeenThisSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(STORAGE_KEYS.welcomeSeen, 'true')
  } catch {
    // ignore storage errors
  }
}

function clearWelcomeSeenThisSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(STORAGE_KEYS.welcomeSeen)
  } catch {
    // ignore storage errors
  }
}

export function FacilityProvider({ children }: { children: ReactNode }) {
  const deviceState = useDeviceState()

  const [portfolioData, setPortfolioData] = useState<PortfolioDataset>(PORTFOLIO_DATA)
  const portfolioDataRef = useRef<PortfolioDataset>(PORTFOLIO_DATA)
  const [laverneAnimations, setLaverneAnimations] = useState<LaverneAnimationMap>({})

  const [phase, setPhase] = useState<FacilityPhase>('loading')
  const [soundMuted, setSoundMuted] = useState<boolean>(() =>
    readStoredBoolean(STORAGE_KEYS.soundMuted, false),
  )
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('neutral')
  const [masterVolume, setMasterVolumeState] = useState<number>(
    () => readStoredVolumeOverride(STORAGE_KEYS.masterVolume) ?? DEFAULT_MASTER_VOLUME,
  )
  const hasVisitorVolumeOverrideRef = useRef<boolean>(
    readStoredVolumeOverride(STORAGE_KEYS.masterVolume) !== null,
  )
  const [instantView, setInstantView] = useState<boolean>(() => {
    const stored = readStoredBoolean(STORAGE_KEYS.instantView, false)
    if (stored) return true
    if (typeof window !== 'undefined') {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    }
    return false
  })
  const [plainMode, setPlainModeState] = useState<boolean>(() =>
    readStoredBoolean(STORAGE_KEYS.plainMode, false),
  )
  const [showSprite, setShowSprite] = useState<boolean>(() =>
    readStoredBoolean(STORAGE_KEYS.showSprite, true),
  )

  const [unlockedTiers, setUnlockedTiers] = useState<Record<string, boolean>>({})
  const [activeWorkEvent, setActiveWorkEvent] = useState<ActiveWorkEvent | null>(null)
  const [activeOrdeal, setActiveOrdeal] = useState<ActiveOrdeal | null>(null)
  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogue | null>(null)
  const [laverneCommand, setLaverneCommand] = useState<LaverneCommand | null>(null)
  const [dontTouchFloor, setDontTouchFloor] = useState<DepartmentId>(() => pickRandomDepartment())
  const [dontTouchPhase, setDontTouchPhase] = useState<DontTouchMePhase>(0)
  const [dontTouchShakeKey, setDontTouchShakeKey] = useState<number>(0)
  const [dontTouchAnimKey, setDontTouchAnimKey] = useState<number>(0)
  const hasAutoOrdealFired = false

  const bannerTimerRef = useRef<number | null>(null)
  const suppressTimerRef = useRef<number | null>(null)
  const clearSuppressedTimerRef = useRef<number | null>(null)
  const dontTouchTimersRef = useRef<number[]>([])
  const dontTouchVoiceCancelRef = useRef<(() => void) | null>(null)
  const dontTouchPhaseRef = useRef<DontTouchMePhase>(0)
  const activeOrdealRef = useRef<ActiveOrdeal | null>(null)
  const lastOrdealTypeRef = useRef<DawnOrdealType | null>(null)
  const soundMutedRef = useRef<boolean>(soundMuted)
  const instantViewRef = useRef<boolean>(instantView)
  const plainModeRef = useRef<boolean>(plainMode)

  const applyLiveAudioMix = useCallback((live: PortfolioDataset, forceAdoptMaster: boolean) => {
    soundEngine.setAudioMix(live.audioMix)
    if (forceAdoptMaster || !hasVisitorVolumeOverrideRef.current) {
      if (forceAdoptMaster) {
        hasVisitorVolumeOverrideRef.current = false
        try {
          window.localStorage.removeItem(STORAGE_KEYS.masterVolume)
        } catch {
          // ignore storage errors
        }
      }
      setMasterVolumeState(live.audioMix.master)
      soundEngine.setMasterVolume(live.audioMix.master)
    }
  }, [])

  const refreshPortfolioData = useCallback(async () => {
    const live = await fetchLivePortfolioDataset()
    portfolioDataRef.current = live
    setPortfolioData(live)
    applyLiveAudioMix(live, true)
  }, [applyLiveAudioMix])

  const refreshLaverneAnimations = useCallback(async () => {
    const clips = await fetchLaverneAnimations()
    setLaverneAnimations(clips)
  }, [])

  useEffect(() => {
    let active = true
    void fetchLivePortfolioDataset().then((live) => {
      if (!active) return
      portfolioDataRef.current = live
      setPortfolioData(live)
      applyLiveAudioMix(live, false)
    })
    void fetchLaverneAnimations().then((clips) => {
      if (!active) return
      setLaverneAnimations(clips)
    })
    return () => {
      active = false
    }
  }, [applyLiveAudioMix])

  const clearOrdealTimers = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current)
      bannerTimerRef.current = null
    }
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current)
      suppressTimerRef.current = null
    }
    if (clearSuppressedTimerRef.current !== null) {
      window.clearTimeout(clearSuppressedTimerRef.current)
      clearSuppressedTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    instantViewRef.current = instantView
    document.documentElement.dataset.instantView = instantView ? 'true' : 'false'
    try {
      window.localStorage.setItem(STORAGE_KEYS.instantView, String(instantView))
    } catch {
      // ignore storage errors
    }
  }, [instantView])

  useEffect(() => {
    plainModeRef.current = plainMode
    document.documentElement.dataset.plainMode = plainMode ? 'true' : 'false'
    try {
      window.localStorage.setItem(STORAGE_KEYS.plainMode, String(plainMode))
    } catch {
      // ignore storage errors
    }
  }, [plainMode])

  useEffect(() => {
    soundMutedRef.current = soundMuted
    soundEngine.setMuted(soundMuted)
    try {
      window.localStorage.setItem(STORAGE_KEYS.soundMuted, String(soundMuted))
    } catch {
      // ignore storage errors
    }
  }, [soundMuted])

  useEffect(() => {
    soundEngine.setMasterVolume(masterVolume)
  }, [masterVolume])

  // Global UI Hover (`hover.mp3`) & Click (`click.mp3`) SFX across public interactive controls
  useEffect(() => {
    if (typeof window === 'undefined') return
    const INTERACTIVE_SELECTOR =
      'button, a[href], [role="tab"], [role="button"], .containment-unit-card'
    let lastHovered: Element | null = null
    let preloaded = false

    const ensurePreloaded = () => {
      if (preloaded || soundMutedRef.current) return
      preloaded = true
      soundEngine.preloadUiSfx()
    }

    const isEligibleControl = (el: Element | null): el is HTMLElement => {
      if (!el || !(el instanceof HTMLElement)) return false
      // Keep /admin audio console & editor clean from public hover/click auto-triggers
      if (el.closest('#admin-control-terminal')) return false
      if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') {
        return false
      }
      return true
    }

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || soundMutedRef.current) return
      const target = e.target instanceof Element ? e.target : null
      const interactive = target?.closest(INTERACTIVE_SELECTOR) ?? null
      if (!isEligibleControl(interactive)) {
        lastHovered = null
        return
      }
      if (interactive === lastHovered) return
      lastHovered = interactive
      ensurePreloaded()
      soundEngine.playHover()
    }

    const onPointerOut = (e: PointerEvent) => {
      if (!lastHovered) return
      const related = e.relatedTarget instanceof Node ? e.relatedTarget : null
      if (!related || !lastHovered.contains(related)) {
        lastHovered = null
      }
    }

    const onClick = (e: MouseEvent) => {
      ensurePreloaded()
      if (soundMutedRef.current) return
      const target = e.target instanceof Element ? e.target : null
      const interactive = target?.closest(INTERACTIVE_SELECTOR) ?? null
      if (!isEligibleControl(interactive)) return
      // Mute toggles & buttons that already triggered an explicit SFX shouldn't double-fire
      if (interactive.id === 'hud-sound-toggle' || interactive.id === 'jukebox-mute-btn') return
      if (soundEngine.wasRecentExplicitSfx(65)) return
      soundEngine.playClick()
    }

    document.addEventListener('pointerover', onPointerOver, { passive: true })
    document.addEventListener('pointerout', onPointerOut, { passive: true })
    document.addEventListener('click', onClick, { passive: true })
    window.addEventListener('keydown', ensurePreloaded, { once: true })

    return () => {
      document.removeEventListener('pointerover', onPointerOver)
      document.removeEventListener('pointerout', onPointerOut)
      document.removeEventListener('click', onClick)
      window.removeEventListener('keydown', ensurePreloaded)
    }
  }, [])

  useEffect(() => {
    return () => {
      clearOrdealTimers()
      soundEngine.stopAllMusic()
    }
  }, [clearOrdealTimers])

  const playSfx = useCallback(
    (kind: SfxKind, param: number | string | VoiceSyllableContext = 0) => {
      if (soundMutedRef.current) return
      switch (kind) {
        case 'hover':
          soundEngine.playHover()
          break
        case 'click':
          soundEngine.playClick()
          break
        case 'toggleOn':
          soundEngine.playToggle(true)
          break
        case 'toggleOff':
          soundEngine.playToggle(false)
          break
        case 'bootReady':
          soundEngine.playBootReady()
          break
        case 'startDay':
          soundEngine.playStartDay()
          break
        case 'peBoxTick':
          soundEngine.playPeBoxTick(typeof param === 'number' ? param : 0)
          break
        case 'neBoxTick':
          soundEngine.playNeBoxTick()
          break
        case 'workGood':
          soundEngine.playWorkResult('GOOD')
          break
        case 'workNormal':
          soundEngine.playWorkResult('NORMAL')
          break
        case 'workBad':
          soundEngine.playWorkResult('BAD')
          break
        case 'ordealAlert':
          soundEngine.playOrdealAlert()
          break
        case 'copySuccess':
          soundEngine.playCopySuccess()
          break
        case 'textBlip':
          soundEngine.playTextBlip()
          break
        case 'angelaVoice':
          soundEngine.playCharacterVoiceBlip(
            'angela',
            typeof param === 'number' ? undefined : param,
          )
          break
        case 'laverneVoice':
          soundEngine.playCharacterVoiceBlip(
            'laverne',
            typeof param === 'number' ? undefined : param,
          )
          break
        case 'slash':
          soundEngine.playSlash()
          break
        case 'bounce':
          soundEngine.playBounce()
          break
        case 'crossbowShot':
          soundEngine.playCrossbowShot()
          break
        case 'ordealWarp':
          soundEngine.playOrdealWarp()
          break
      }
    },
    [],
  )

  const toggleSoundMuted = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev
      soundMutedRef.current = next
      soundEngine.setMuted(next)
      if (!next) {
        soundEngine.playToggle(true)
      }
      return next
    })
  }, [])

  const toggleInstantView = useCallback(() => {
    setInstantView((prev) => {
      const next = !prev
      instantViewRef.current = next
      if (!soundMutedRef.current) {
        soundEngine.playToggle(next)
      }
      return next
    })
  }, [])

  const toggleShowSprite = useCallback(() => {
    setShowSprite((prev) => {
      const next = !prev
      if (!soundMutedRef.current) {
        soundEngine.playToggle(next)
      }
      try {
        window.localStorage.setItem(STORAGE_KEYS.showSprite, String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }, [])

  const selectBgmTrack = useCallback((track: BgmTrackId) => {
    setBgmTrack(track)
    if (!soundMutedRef.current) {
      soundEngine.playClick()
    }
    soundEngine.selectTrack(track, soundMutedRef.current)
  }, [])

  const setMasterVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol))
    hasVisitorVolumeOverrideRef.current = true
    setMasterVolumeState(clamped)
    soundEngine.setMasterVolume(clamped)
    try {
      window.localStorage.setItem(STORAGE_KEYS.masterVolume, String(clamped))
    } catch {
      // ignore storage errors
    }
  }, [])

  const dispatchLaverneAction = useCallback((action: LaverneRemoteAction) => {
    if (!soundMutedRef.current && (action === 'talk' || action === 'dance')) {
      soundEngine.playClick()
    }
    setLaverneCommand({
      id: Date.now() + Math.random(),
      action,
    })
  }, [])

  const triggerLavernePanic = useCallback(() => {
    setLaverneCommand({
      id: Date.now() + Math.random(),
      action: 'panic',
    })
  }, [])

  const triggerLaverneDeath = useCallback(() => {
    setLaverneCommand({
      id: Date.now() + Math.random(),
      action: 'death',
    })
  }, [])

  const clearDontTouchTimers = useCallback(() => {
    for (const id of dontTouchTimersRef.current) {
      window.clearTimeout(id)
    }
    dontTouchTimersRef.current = []
    if (dontTouchVoiceCancelRef.current) {
      dontTouchVoiceCancelRef.current()
      dontTouchVoiceCancelRef.current = null
    }
  }, [])

  const resetDontTouchMe = useCallback(() => {
    clearDontTouchTimers()
    dontTouchPhaseRef.current = 0
    setDontTouchPhase(0)
    soundEngine.stopDontTouchSfx()
  }, [clearDontTouchTimers])

  const triggerDontTouchMe = useCallback(
    (forcedEvent?: 1 | 2 | 3) => {
      // Completely disabled in Plain Portfolio Mode (Low Stimulation)
      if (plainModeRef.current) return

      const cur = dontTouchPhaseRef.current
      // Ignore extra clicks while any non-interruptible Don't Touch Me event cutscene is actively running
      if (
        cur === 'warning' ||
        cur === 'allDie' ||
        cur === 3 ||
        cur === 'blackout' ||
        cur === 'crash' ||
        cur === 'crtOff' ||
        cur === 'rebooting'
      ) {
        return
      }

      // Fresh click: randomly roll 1 of 3 iconic Lobotomy Corp events!
      // (If already mid-way through Event 3's 3-click glass crack at cur === 1 or 2, keep advancing Event 3!)
      if (cur === 0) {
        const outcome: 1 | 2 | 3 =
          forcedEvent ?? ((Math.floor(Math.random() * 3) + 1) as 1 | 2 | 3)

        // EVENT 1 — WARNING (Mood Down): Fast full-screen WebP (2.02s) + 480ms smooth fade-out,
        // random Warningclick1/2 SFX, Laverne Panic, NO site reset
        if (outcome === 1) {
          clearDontTouchTimers()
          dontTouchPhaseRef.current = 'warning'
          setDontTouchPhase('warning')
          setDontTouchAnimKey((k) => k + 1)
          setDontTouchShakeKey((k) => k + 1)
          soundEngine.playDontTouchSfx(Math.random() < 0.5 ? 'warningClick1' : 'warningClick2')
          triggerLavernePanic()

          const tClearWarning = window.setTimeout(() => {
            dontTouchPhaseRef.current = 0
            setDontTouchPhase(0)
            dontTouchTimersRef.current = []
          }, 2540)
          dontTouchTimersRef.current = [tClearWarning]
          return
        }

        // EVENT 2 — ALL AGENTS DIE: Moderate-speed blood-drip WebP (~3.23s) + AllAgentDies.mp3 + triggerLaverneDeath, NO site reset
        if (outcome === 2) {
          clearDontTouchTimers()
          dontTouchPhaseRef.current = 'allDie'
          setDontTouchPhase('allDie')
          setDontTouchAnimKey((k) => k + 1)
          setDontTouchShakeKey((k) => k + 1)
          soundEngine.playDontTouchSfx('allAgentDies')
          triggerLaverneDeath()

          const tClearAllDie = window.setTimeout(() => {
            dontTouchPhaseRef.current = 0
            setDontTouchPhase(0)
            dontTouchTimersRef.current = []
          }, 3300)
          dontTouchTimersRef.current = [tClearAllDie]
          return
        }

        // EVENT 3 (Click 1 of 3) — Stage 1 Glass Crack
        dontTouchPhaseRef.current = 1
        setDontTouchPhase(1)
        setDontTouchShakeKey((k) => k + 1)
        soundEngine.playDontTouchSfx('glass1')
        return
      }

      // EVENT 3 (Click 2 of 3) — Stage 2 Heavier Glass Crack
      if (cur === 1) {
        dontTouchPhaseRef.current = 2
        setDontTouchPhase(2)
        setDontTouchShakeKey((k) => k + 1)
        soundEngine.playDontTouchSfx('glass2')
        return
      }

      // EVENT 3 (Click 3 of 3): Full Containment Breach / Facility Crash Sequence
      clearDontTouchTimers()
      clearOrdealTimers()
      soundEngine.cutAllMusicImmediately()
      setBgmTrack('neutral')

      // Prime TVstatic.mp3 inside this user gesture so delayed CRT turn-on playback never gets blocked
      soundEngine.primeDontTouchSfx('tvStatic')

      // Step 1: Violent shake + Stage 3 full shattered screen + BrokenGlassEffect3.mp3
      // Keep Stage 3 shattered screen visible while DontTouchMe.mp3 plays in full!
      dontTouchPhaseRef.current = 3
      setDontTouchPhase(3)
      setDontTouchShakeKey((k) => k + 1)
      soundEngine.playDontTouchSfx('glass3')

      // Step 2: Play DontTouchMe.mp3 and wait for its `ended` event (with safe fallback) BEFORE blacking out
      dontTouchVoiceCancelRef.current = soundEngine.playDontTouchVoice(() => {
        dontTouchVoiceCancelRef.current = null

        // Step 3: ONLY AFTER DontTouchMe.mp3 finishes -> snap to pure pitch black for 400ms
        dontTouchPhaseRef.current = 'blackout'
        setDontTouchPhase('blackout')

        // Step 4 (+400ms): CRT TV Turn-On Flicker (~220ms) + Distorted Upside-Down Crash Screen + TVstatic.mp3
        const tCrash = window.setTimeout(() => {
          dontTouchPhaseRef.current = 'crash'
          setDontTouchPhase('crash')
          soundEngine.playDontTouchSfx('tvStatic')
        }, 400)

        // Step 5 (+3300ms -> ~2.9s crash screen hold): 2-Stage CRT TV Turn-Off Collapse (~340ms)
        // Stage A (~180ms): vertical squash into bright glowing horizontal line
        // Stage B (~160ms): horizontal collapse into bright center white dot -> fade to black
        const tCrtOff = window.setTimeout(() => {
          dontTouchPhaseRef.current = 'crtOff'
          setDontTouchPhase('crtOff')
        }, 3300)

        // Step 5b (+3480ms): Cut TVstatic.mp3 dead silent right as Stage B collapses into the center dot
        const tCutStatic = window.setTimeout(() => {
          soundEngine.stopDontTouchSfx()
        }, 3480)

        // Step 6 (+3660ms): Hold ~400ms on pure black while resetting facility back to the Title Screen
        const tRebootBlack = window.setTimeout(() => {
          soundEngine.stopDontTouchSfx()
          dontTouchPhaseRef.current = 'rebooting'
          setDontTouchPhase('rebooting')
          clearWelcomeSeenThisSession()
          activeOrdealRef.current = null
          setActiveOrdeal(null)
          setActiveWorkEvent(null)
          setActiveDialogue(null)
          setUnlockedTiers({})
          setDontTouchFloor((prev) => pickRandomDepartment(prev))
          setPhase('loading')
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'auto' })
          }
        }, 3660)

        // Step 7 (+4060ms): Lift blackout to reveal fresh Lobotomy Corp Title Screen
        const tDone = window.setTimeout(() => {
          dontTouchPhaseRef.current = 0
          setDontTouchPhase(0)
          dontTouchTimersRef.current = []
        }, 4060)

        dontTouchTimersRef.current = [tCrash, tCrtOff, tCutStatic, tRebootBlack, tDone]
      })
    },
    [clearDontTouchTimers, clearOrdealTimers, triggerLaverneDeath, triggerLavernePanic],
  )

  useEffect(() => {
    return () => {
      clearDontTouchTimers()
    }
  }, [clearDontTouchTimers])

  const setPlainMode = useCallback(
    (enabled: boolean) => {
      plainModeRef.current = enabled
      setPlainModeState(enabled)
      if (!soundMutedRef.current) {
        soundEngine.playToggle(enabled)
      }
      if (enabled) {
        clearOrdealTimers()
        resetDontTouchMe()
        if (activeOrdealRef.current) {
          activeOrdealRef.current = null
          setActiveOrdeal(null)
          setBgmTrack('neutral')
          soundEngine.exitOrdealMusic(soundMutedRef.current)
        }
      }
    },
    [clearOrdealTimers, resetDontTouchMe],
  )

  const togglePlainMode = useCallback(() => {
    setPlainMode(!plainModeRef.current)
  }, [setPlainMode])

  const startDay = useCallback(() => {
    plainModeRef.current = false
    setPlainModeState(false)
    if (!soundMutedRef.current) {
      soundEngine.playStartDay()
    }
    setBgmTrack('neutral')
    soundEngine.startDayMusic(soundMutedRef.current)
    setPhase('hub')

    // Auto-play Angela's 3-line Welcome Briefing once per session (skipped if Instant View is ON)
    if (!instantViewRef.current && !hasSeenWelcomeThisSession()) {
      markWelcomeSeenThisSession()
      setActiveDialogue({
        id: `welcome-${Date.now()}`,
        dayLabel: 'DAY 01',
        lines: getWelcomeBriefingLines(
          portfolioDataRef.current.profile.status,
          portfolioDataRef.current.angelaWelcome,
        ),
      })
    }
  }, [])

  const enterPlainPortfolio = useCallback(() => {
    plainModeRef.current = true
    setPlainModeState(true)
    clearOrdealTimers()
    resetDontTouchMe()
    activeOrdealRef.current = null
    setActiveOrdeal(null)
    setActiveDialogue(null)
    if (!soundMutedRef.current) {
      soundEngine.playClick()
    }
    soundEngine.stopAllMusic()
    setBgmTrack('neutral')
    setPhase('hub')
  }, [clearOrdealTimers, resetDontTouchMe])

  const rebootFacility = useCallback(() => {
    if (!soundMutedRef.current) {
      soundEngine.playClick()
    }
    clearOrdealTimers()
    resetDontTouchMe()
    soundEngine.stopAllMusic()
    setBgmTrack('neutral')
    activeOrdealRef.current = null
    setActiveOrdeal(null)
    setActiveWorkEvent(null)
    setActiveDialogue(null)
    setPhase('loading')
  }, [clearOrdealTimers, resetDontTouchMe])

  const unlockTier = useCallback((tierId: string) => {
    setUnlockedTiers((prev) => {
      if (prev[tierId]) return prev
      return { ...prev, [tierId]: true }
    })
  }, [])

  const startWorkEvent = useCallback((event: Omit<ActiveWorkEvent, 'startedAt'>) => {
    setActiveWorkEvent({
      ...event,
      startedAt: Date.now(),
    })
  }, [])

  const clearWorkEvent = useCallback(() => {
    setActiveWorkEvent(null)
  }, [])

  const openAngelaBriefing = useCallback(() => {
    if (!soundMutedRef.current) {
      soundEngine.playClick()
    }
    setActiveDialogue({
      id: `briefing-${Date.now()}`,
      dayLabel: 'DAY 01',
      lines: getAngelaBriefingLines(portfolioDataRef.current.profile.status),
    })
  }, [])

  const closeDialogue = useCallback(() => {
    setActiveDialogue(null)
  }, [])

  const dismissOrdealBanner = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current)
      bannerTimerRef.current = null
    }
    setActiveOrdeal((prev) => {
      const next = prev ? { ...prev, bannerVisible: false } : null
      activeOrdealRef.current = next
      return next
    })
  }, [])

  const suppressOrdeal = useCallback(() => {
    if (!activeOrdealRef.current || activeOrdealRef.current.status === 'suppressed') {
      return
    }
    clearOrdealTimers()
    if (!soundMutedRef.current) {
      soundEngine.playWorkResult('GOOD')
    }
    setBgmTrack('neutral')
    soundEngine.exitOrdealMusic(soundMutedRef.current)

    setActiveOrdeal((prev) => {
      const next: ActiveOrdeal | null = prev
        ? {
            ...prev,
            status: 'suppressed',
            bannerVisible: false,
          }
        : null
      activeOrdealRef.current = next
      return next
    })

    clearSuppressedTimerRef.current = window.setTimeout(() => {
      activeOrdealRef.current = null
      setActiveOrdeal(null)
      clearSuppressedTimerRef.current = null
    }, ORDEAL_SUPPRESSED_TOAST_MS)
  }, [clearOrdealTimers])

  const triggerOrdeal = useCallback(
    (source: 'auto' | 'manual' = 'manual') => {
      // Ordeals are strictly manual-only (triggered exclusively from Chesed's Welfare Team)
      if (source === 'auto') {
        return
      }

      // Plain Portfolio Mode and mobile phones completely disable Ordeals
      if (plainModeRef.current || !deviceState.supportsLaverne) {
        return
      }

      // STRICT LOCK: Never allow overlapping Ordeals while one is active or finishing suppression
      if (activeOrdealRef.current !== null) {
        return
      }

      clearOrdealTimers()

      if (!soundMutedRef.current) {
        soundEngine.playOrdealAlert()
      }
      setBgmTrack('ordeal')
      soundEngine.enterOrdealMusic(soundMutedRef.current)

      // Randomly select 1 of the 4 Dawn Ordeals (avoid repeating the immediately previous one)
      const candidates = DAWN_ORDEAL_TYPES.filter((t) => t !== lastOrdealTypeRef.current)
      const chosenType = candidates[Math.floor(Math.random() * candidates.length)] ?? 'crimson'
      lastOrdealTypeRef.current = chosenType
      const cfg = DAWN_ORDEALS[chosenType]

      const now = Date.now()
      const nextOrdeal: ActiveOrdeal = {
        id: `ordeal-${chosenType}-${now}`,
        ordealType: chosenType,
        title: cfg.bannerTitle,
        subtitle: cfg.bannerSubtitle,
        quote: cfg.quote,
        primaryColor: cfg.primaryColor,
        secondaryColor: cfg.secondaryColor,
        bgTint: cfg.bgTint,
        source,
        status: 'active',
        bannerVisible: true,
        triggeredAt: now,
      }

      activeOrdealRef.current = nextOrdeal
      setActiveOrdeal(nextOrdeal)

      bannerTimerRef.current = window.setTimeout(() => {
        setActiveOrdeal((prev) => {
          const updated = prev ? { ...prev, bannerVisible: false } : null
          activeOrdealRef.current = updated
          return updated
        })
        bannerTimerRef.current = null
      }, ORDEAL_BANNER_MS)

      suppressTimerRef.current = window.setTimeout(() => {
        suppressOrdeal()
      }, ORDEAL_AUTO_SUPPRESS_MS)
    },
    [clearOrdealTimers, deviceState.supportsLaverne, suppressOrdeal],
  )

  const value = useMemo<FacilityContextValue>(
    () => ({
      ...deviceState,
      phase,
      soundMuted,
      bgmTrack,
      masterVolume,
      bgmVolume: masterVolume,
      instantView,
      plainMode,
      showSprite,
      portfolioData,
      laverneAnimations,
      unlockedTiers,
      activeWorkEvent,
      activeOrdeal,
      activeDialogue,
      laverneCommand,
      dontTouchFloor,
      dontTouchPhase,
      dontTouchShakeKey,
      dontTouchAnimKey,
      hasAutoOrdealFired,
      toggleSoundMuted,
      selectBgmTrack,
      setMasterVolume,
      setBgmVolume: setMasterVolume,
      toggleInstantView,
      setPlainMode,
      togglePlainMode,
      toggleShowSprite,
      startDay,
      enterPlainPortfolio,
      rebootFacility,
      unlockTier,
      startWorkEvent,
      clearWorkEvent,
      triggerOrdeal,
      suppressOrdeal,
      dismissOrdealBanner,
      openAngelaBriefing,
      closeDialogue,
      dispatchLaverneAction,
      triggerLavernePanic,
      triggerLaverneDeath,
      triggerDontTouchMe,
      playSfx,
      refreshPortfolioData,
      refreshLaverneAnimations,
    }),
    [
      deviceState,
      phase,
      soundMuted,
      bgmTrack,
      masterVolume,
      instantView,
      plainMode,
      showSprite,
      portfolioData,
      laverneAnimations,
      unlockedTiers,
      activeWorkEvent,
      activeOrdeal,
      activeDialogue,
      laverneCommand,
      dontTouchFloor,
      dontTouchPhase,
      dontTouchShakeKey,
      dontTouchAnimKey,
      hasAutoOrdealFired,
      toggleSoundMuted,
      selectBgmTrack,
      setMasterVolume,
      toggleInstantView,
      setPlainMode,
      togglePlainMode,
      toggleShowSprite,
      startDay,
      enterPlainPortfolio,
      rebootFacility,
      unlockTier,
      startWorkEvent,
      clearWorkEvent,
      triggerOrdeal,
      suppressOrdeal,
      dismissOrdealBanner,
      openAngelaBriefing,
      closeDialogue,
      dispatchLaverneAction,
      triggerLavernePanic,
      triggerLaverneDeath,
      triggerDontTouchMe,
      playSfx,
      refreshPortfolioData,
      refreshLaverneAnimations,
    ],
  )

  return <FacilityContext.Provider value={value}>{children}</FacilityContext.Provider>
}
