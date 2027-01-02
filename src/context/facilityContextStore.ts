import { createContext } from 'react'
import type { DialogueLine } from '../data/dialogues'
import type { DawnOrdealType } from '../data/laverneRig'
import type {
  DepartmentId,
  PortfolioDataset,
  RiskLevel,
  WorkType,
} from '../data/portfolioData'
import type { DeviceState } from '../hooks/useDeviceState'
import type { LaverneAnimationMap } from '../lib/laverneAnimator'
import type { BgmTrackId, VoiceSyllableContext, WorkOutcome } from '../utils/soundEngine'

export type FacilityPhase = 'loading' | 'hub'

export type DontTouchMePhase =
  | 0
  | 'warning'
  | 'allDie'
  | 1
  | 2
  | 3
  | 'blackout'
  | 'crash'
  | 'crtOff'
  | 'rebooting'

export type LaverneRemoteAction = 'talk' | 'dance' | 'panic' | 'death'

export interface LaverneCommand {
  id: number
  action: LaverneRemoteAction
}

export type SfxKind =
  | 'hover'
  | 'click'
  | 'toggleOn'
  | 'toggleOff'
  | 'bootReady'
  | 'startDay'
  | 'peBoxTick'
  | 'neBoxTick'
  | 'workGood'
  | 'workNormal'
  | 'workBad'
  | 'ordealAlert'
  | 'copySuccess'
  | 'textBlip'
  | 'angelaVoice'
  | 'laverneVoice'
  | 'slash'
  | 'bounce'
  | 'crossbowShot'
  | 'ordealWarp'

export interface ActiveWorkEvent {
  tierId: string
  unitCode: string
  tierTitle: string
  risk: RiskLevel
  workType: WorkType
  outcome?: WorkOutcome
  startedAt: number
}

export interface ActiveOrdeal {
  id: string
  ordealType: DawnOrdealType
  title: string
  subtitle: string
  quote: string
  primaryColor: string
  secondaryColor: string
  bgTint: string
  source: 'auto' | 'manual'
  status: 'active' | 'suppressed'
  bannerVisible: boolean
  triggeredAt: number
}

export interface ActiveDialogue {
  id: string
  dayLabel: string
  lines: DialogueLine[]
}

export interface FacilityContextValue extends DeviceState {
  phase: FacilityPhase
  soundMuted: boolean
  bgmTrack: BgmTrackId
  masterVolume: number
  /** Alias of `masterVolume` kept for backwards compatibility */
  bgmVolume: number
  instantView: boolean
  plainMode: boolean
  showSprite: boolean
  portfolioData: PortfolioDataset
  laverneAnimations: LaverneAnimationMap
  unlockedTiers: Record<string, boolean>
  activeWorkEvent: ActiveWorkEvent | null
  activeOrdeal: ActiveOrdeal | null
  activeDialogue: ActiveDialogue | null
  laverneCommand: LaverneCommand | null
  dontTouchFloor: DepartmentId
  dontTouchPhase: DontTouchMePhase
  dontTouchShakeKey: number
  dontTouchAnimKey: number
  hasAutoOrdealFired: boolean
  toggleSoundMuted: () => void
  selectBgmTrack: (track: BgmTrackId) => void
  setMasterVolume: (volume: number) => void
  /** Alias of `setMasterVolume` kept for backwards compatibility */
  setBgmVolume: (volume: number) => void
  toggleInstantView: () => void
  setPlainMode: (enabled: boolean) => void
  togglePlainMode: () => void
  toggleShowSprite: () => void
  dispatchLaverneAction: (action: LaverneRemoteAction) => void
  triggerLavernePanic: () => void
  triggerLaverneDeath: () => void
  triggerDontTouchMe: (forcedEvent?: 1 | 2 | 3) => void
  startDay: () => void
  enterPlainPortfolio: () => void
  rebootFacility: () => void
  unlockTier: (tierId: string) => void
  startWorkEvent: (event: Omit<ActiveWorkEvent, 'startedAt'>) => void
  clearWorkEvent: () => void
  triggerOrdeal: (source?: 'auto' | 'manual') => void
  suppressOrdeal: () => void
  dismissOrdealBanner: () => void
  openAngelaBriefing: () => void
  closeDialogue: () => void
  playSfx: (kind: SfxKind, param?: number | string | VoiceSyllableContext) => void
  refreshPortfolioData: () => Promise<void>
  refreshLaverneAnimations: () => Promise<void>
}

export const FacilityContext = createContext<FacilityContextValue | null>(null)
