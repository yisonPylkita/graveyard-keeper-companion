import {
  DECORATION_BY_ID,
  DECORATIONS,
  HEADSTONES,
  FENCES,
  isDecorationAvailable,
} from '../data/decorations'
import type { DlcSettings, GraveRatingResult, PreparationState } from './types'
import { clamp, roundHalfEvenToTenth } from './utils'
import { calculateCorpseMetrics } from './corpse'

export const EMPTY_HEADSTONE_ID = ''
export const EMPTY_FENCE_ID = ''

export const DEFAULT_DECORATION_CONFIG = {
  headstoneId: 'gravestone',
  fenceId: 'stone-grave-fence',
  headstoneCondition: 100,
  fenceCondition: 100,
  priestessRing: false,
}

export interface DecorationBreakdown {
  headstoneRating: number
  fenceRating: number
  ringRating: number
  headstoneQuality: number
  fenceQuality: number
  rawTotal: number
  effectiveTotal: number
  conditionLoss: number
  repairedQuality: number
}

export function decorationRating(id: string): number {
  if (!id) return 0
  return DECORATION_BY_ID[id]?.rating ?? 0
}

export function calculateDecorationBreakdown(config: {
  headstoneId: string
  fenceId: string
  headstoneCondition: number
  fenceCondition: number
  priestessRing: boolean
}): DecorationBreakdown {
  const headstone = config.headstoneId ? DECORATION_BY_ID[config.headstoneId] : undefined
  const fence = config.fenceId ? DECORATION_BY_ID[config.fenceId] : undefined
  const headstoneRating = headstone?.rating ?? 0
  const fenceRating = fence?.rating ?? 0
  const ringRating = config.priestessRing ? 1 : 0
  const headstoneCondition = clamp(config.headstoneCondition, 0, 100)
  const fenceCondition = clamp(config.fenceCondition, 0, 100)
  const headstoneQuality = roundHalfEvenToTenth((headstoneRating * headstoneCondition) / 100)
  const fenceQuality = roundHalfEvenToTenth((fenceRating * fenceCondition) / 100)
  const rawTotal = headstoneQuality + fenceQuality + ringRating
  const effectiveTotal = Math.floor(rawTotal)
  const repairedQuality = Math.floor(headstoneRating + fenceRating + ringRating)
  return {
    headstoneRating,
    fenceRating,
    ringRating,
    headstoneQuality,
    fenceQuality,
    rawTotal,
    effectiveTotal,
    conditionLoss: Math.max(0, repairedQuality - effectiveTotal),
    repairedQuality,
  }
}

export function calculateGraveRating(
  state: PreparationState,
  config: {
    headstoneId: string
    fenceId: string
    headstoneCondition: number
    fenceCondition: number
    priestessRing: boolean
  },
  unlockedDecorationMax: number,
): GraveRatingResult {
  const metrics = calculateCorpseMetrics(state.corpse)
  const breakdown = calculateDecorationBreakdown(config)
  const displayedRed = metrics.displayedRed
  const usableWhite = metrics.freshness.usableWhite
  const maxUnlockedDecoration = Math.max(0, Math.floor(unlockedDecorationMax))
  const graveRating = Math.min(usableWhite, breakdown.effectiveTotal - displayedRed)
  const maxRatingWithCurrentDecorations = Math.min(
    usableWhite,
    breakdown.repairedQuality - displayedRed,
  )
  const maxRatingWithUnlockedDecorations = Math.min(
    usableWhite,
    maxUnlockedDecoration - displayedRed,
  )
  const decorationNeededForFullPotential = displayedRed + usableWhite
  const unusedDecoration = Math.max(0, breakdown.effectiveTotal - displayedRed - usableWhite)

  return {
    effectiveDecoration: breakdown.effectiveTotal,
    rawDecoration: breakdown.rawTotal,
    decorationNeededForFullPotential,
    unusedDecoration,
    graveRating,
    usableWhite,
    displayedRed,
    maxRatingWithCurrentDecorations,
    maxRatingWithUnlockedDecorations,
    maxUnlockedDecoration,
    repairedDecoration: breakdown.repairedQuality,
    conditionLoss: breakdown.conditionLoss,
  }
}

export function maxDecorationForUnlocked(unlockedIds: Iterable<string>, dlc: DlcSettings): number {
  const unlocked = new Set(unlockedIds)
  let headstone = 0
  let fence = 0
  for (const decoration of DECORATIONS) {
    if (!unlocked.has(decoration.id)) continue
    if (!isDecorationAvailable(decoration, dlc)) continue
    if (decoration.type === 'headstone') {
      headstone = Math.max(headstone, decoration.rating)
    } else {
      fence = Math.max(fence, decoration.rating)
    }
  }
  return headstone + fence
}

export function allDecorationIdsForDlc(dlc: DlcSettings): string[] {
  return DECORATIONS.filter((decoration) => isDecorationAvailable(decoration, dlc)).map(
    (decoration) => decoration.id,
  )
}

export function latestHeadstoneMaxForDlc(dlc: DlcSettings): number {
  return HEADSTONES.filter((decoration) => isDecorationAvailable(decoration, dlc)).reduce(
    (maximum, decoration) => Math.max(maximum, decoration.rating),
    0,
  )
}

export function latestFenceMaxForDlc(dlc: DlcSettings): number {
  return FENCES.filter((decoration) => isDecorationAvailable(decoration, dlc)).reduce(
    (maximum, decoration) => Math.max(maximum, decoration.rating),
    0,
  )
}

export function decorationOptionsForDlc(
  type: 'headstone' | 'fence',
  dlc: DlcSettings,
  unlockedIds?: Iterable<string>,
): typeof DECORATIONS {
  const unlocked = unlockedIds ? new Set(unlockedIds) : null
  return DECORATIONS.filter(
    (decoration) =>
      decoration.type === type &&
      isDecorationAvailable(decoration, dlc) &&
      (!unlocked || unlocked.has(decoration.id)),
  )
}

export function bestDecorationForDlc(type: 'headstone' | 'fence', dlc: DlcSettings): string {
  const options = decorationOptionsForDlc(type, dlc)
  return (
    options.reduce(
      (best, decoration) => (decoration.rating > (best?.rating ?? 0) ? decoration : best),
      options[0],
    )?.id ?? (type === 'headstone' ? EMPTY_HEADSTONE_ID : EMPTY_FENCE_ID)
  )
}
