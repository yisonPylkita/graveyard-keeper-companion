export type DlcId = 'breakingDead' | 'strangerSins' | 'gameOfCrone' | 'betterSaveSoul'

export type DlcSettings = Record<DlcId, boolean>

export type OrganFamily =
  'skull' | 'bone' | 'flesh' | 'skin' | 'blood' | 'fat' | 'heart' | 'brain' | 'intestines'

export type InjectionId =
  'lye' | 'glue' | 'silver' | 'gold' | 'dark' | 'acid' | 'restore' | 'preservative'

export type UseIntent = 'burial' | 'cremation' | 'zombie'

export type SkullBalance = {
  red: number
  white: number
}

export interface Organ {
  id: string
  family: OrganFamily
  red: number
  white: number
  dark: boolean
  label?: string
}

export interface CorpseState {
  parts: Partial<Record<OrganFamily, Organ>>
  unresolved: SkullBalance
  injections: InjectionId[]
  surgicalMistakes: number
  freshness: number
  preserved: boolean
  decayMultiplier: number
  greenSkullsOverride: number | null
}

export interface ResourceInventory {
  injections: Record<InjectionId, number>
  sinShards: number
}

export interface PreparationState {
  corpse: CorpseState
  tray: Organ[]
  resources: ResourceInventory
}

export type DecorationType = 'headstone' | 'fence'

export interface Decoration {
  id: string
  name: string
  type: DecorationType
  rating: number
  dlc: 'base' | 'gameOfCrone' | 'betterSaveSoul'
  technology: string
  source: string
  materials: string[]
}

export interface DecorationConfiguration {
  headstoneId: string
  fenceId: string
  headstoneCondition: number
  fenceCondition: number
  priestessRing: boolean
}

export interface GraveRatingResult {
  effectiveDecoration: number
  rawDecoration: number
  decorationNeededForFullPotential: number
  unusedDecoration: number
  graveRating: number
  usableWhite: number
  displayedRed: number
  maxRatingWithCurrentDecorations: number
  maxRatingWithUnlockedDecorations: number
  maxUnlockedDecoration: number
  repairedDecoration: number
  conditionLoss: number
}

export interface FreshnessResult {
  freshness: number
  roundedFreshness: number
  effectiveFreshness: number
  usableWhite: number
  lostWhite: number
  greenSkulls: number
  manualOverride: boolean
  resurrectionEligible: boolean
}

export interface CorpseMetrics {
  signedRed: number
  signedWhite: number
  displayedRed: number
  totalWhite: number
  freshness: FreshnessResult
}

export interface SavedCorpseSummary {
  signedRed: number
  signedWhite: number
  totalWhite: number
  displayedRed: number
  usableWhite: number
  freshness: number
  greenSkulls: number
}

export interface SermonPrayer {
  id: string
  name: string
  requirements: [number, number, number]
  moneyBonus: [number, number, number]
  faithBonus: [number, number, number]
  notes: string
}

export type SermonQuality = 'copper' | 'silver' | 'gold'
