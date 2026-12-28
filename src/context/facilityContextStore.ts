import { createContext } from 'react'
import type { DialogueLine } from '../data/dialogues'
import type { DawnOrdealType } from '../data/laverneRig'
import type {
  PortfolioDataset,
  RiskLevel,
  WorkType,
} from '../data/portfolioData'
import type { DeviceState } from '../hooks/useDeviceState'
import type { WorkOutcome } from '../utils/soundEngine'

export type FacilityPhase = 'loading' | 'hub'

export type SfxKind =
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
  instantView: boolean
  showSprite: boolean
  portfolioData: PortfolioDataset
  unlockedTiers: Record<string, boolean>
  activeWorkEvent: ActiveWorkEvent | null
  activeOrdeal: ActiveOrdeal | null
  activeDialogue: ActiveDialogue | null
  hasAutoOrdealFired: boolean
  toggleSoundMuted: () => void
  toggleInstantView: () => void
  toggleShowSprite: () => void
  startDay: () => void
  rebootFacility: () => void
  unlockTier: (tierId: string) => void
  startWorkEvent: (event: Omit<ActiveWorkEvent, 'startedAt'>) => void
  clearWorkEvent: () => void
  triggerOrdeal: (source?: 'auto' | 'manual') => void
  suppressOrdeal: () => void
  dismissOrdealBanner: () => void
  openAngelaBriefing: () => void
  closeDialogue: () => void
  playSfx: (kind: SfxKind, step?: number) => void
  refreshPortfolioData: () => Promise<void>
}

export const FacilityContext = createContext<FacilityContextValue | null>(null)
