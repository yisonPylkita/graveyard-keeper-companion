import type {
  DecorationConfiguration,
  DlcId,
  DlcSettings,
  InjectionId,
  Organ,
  OrganFamily,
  PreparationState,
  SavedCorpseSummary,
  UseIntent,
} from '../domain/types'
import type { CostWeights, PreparationAction } from '../domain/actions'
import type { OptimizationObjective } from '../domain/optimization'

export interface DisplaySettings {
  showSignedValues: boolean
  showZombieDecimals: boolean
  reducedMotion: boolean
  compactNumbers: boolean
}

export interface ProgressionSettings {
  hasCultist: boolean
  churchRating: number
  moneyBonusPercent: number
  faithBonusPercent: number
}

export interface AppSettings {
  dlc: DlcSettings
  unlockedDecorationIds: string[]
  defaultResources: {
    injections: Record<InjectionId, number>
    sinShards: number
  }
  costWeights: CostWeights
  display: DisplaySettings
  progression: ProgressionSettings
  optimizer: {
    maxActions: number
    maxStates: number
    timeLimitMs: number
  }
}

export interface CalculatorBaseline {
  signedRed: number
  signedWhite: number
  freshness: number
  greenSkullsOverride: number | null
  appliedInjections: InjectionId[]
  surgicalMistakes: number
  presentStandardFamilies: OrganFamily[]
}

export interface CalculatorLogEntry {
  action: PreparationAction
  label: string
  delta: string
  relativeCost: number
  timestamp: string
}

export interface CalculatorSession {
  baseline: CalculatorBaseline
  prep: PreparationState
  history: PreparationState[]
  historyIndex: number
  log: CalculatorLogEntry[]
  decorations: DecorationConfiguration
  useIntent: UseIntent
  mode: 'quick' | 'advanced'
  presetId: string | null
  name: string
  notes: string
  optimizerObjective?: OptimizationObjective
  optimizerTarget?: number
}

export interface WorkshopHistoryEntry {
  prep: PreparationState
  inventory: Organ[]
}

export interface WorkshopSession {
  prep: PreparationState
  inventory: Organ[]
  history: WorkshopHistoryEntry[]
  historyIndex: number
  selectedOrganId: string | null
  log: string[]
  name: string
}

export interface SavedCorpse {
  id: string
  name: string
  notes: string
  createdAt: string
  updatedAt: string
  summary: SavedCorpseSummary
  session: CalculatorSession
}

export interface SavedGraveCorpse {
  signedRed: number
  signedWhite: number
  freshness: number
  greenSkullsOverride: number | null
}

export type GraveStatus = 'buried' | 'dugEmpty' | 'marked'

export interface SavedGrave {
  id: string
  name: string
  notes: string
  status: GraveStatus
  corpse: SavedGraveCorpse | null
  decorations: DecorationConfiguration
  createdAt: string
  updatedAt: string
}

export interface ZombieCandidate {
  id: string
  name: string
  notes: string
  totalWhite: number
  freshness: number
  createdAt: string
}

export interface NonGraveEntry {
  id: string
  name: string
  rating: number
  createdAt: string
}

export interface AppData {
  schemaVersion: number
  settings: AppSettings
  calculator: CalculatorSession
  workshop: WorkshopSession
  savedCorpses: SavedCorpse[]
  savedGraves: SavedGrave[]
  zombieCandidates: ZombieCandidate[]
  nonGraveEntries: NonGraveEntry[]
  lastUpdated: string
}

export interface OptimizationUiPreferences {
  objective: OptimizationObjective
  target: number
  targetMode: 'current' | 'unlocked'
  requireEligibility: boolean
  allowGold: boolean
  allowExtractions: boolean
  allowInsertions: boolean
  allowEnhancements: boolean
  maxActions: number
}

export type DlcToggle = (dlc: DlcId) => void
