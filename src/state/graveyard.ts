import {
  createAdvancedPreparation,
  createEmptyResources,
  calculateCorpseMetrics,
} from '../domain/corpse'
import { calculateGraveRating, maxDecorationForUnlocked } from '../domain/graveyard'
import type { GraveRatingResult, PreparationState } from '../domain/types'
import type { AppSettings, NonGraveEntry, SavedGrave } from './types'

export interface GraveComputation {
  grave: SavedGrave
  rating: number
  maxRating: number
  repairedRating: number
  usableWhite: number
  displayedRed: number
  totalWhite: number
  effectiveDecoration: number
  decorationNeeded: number
  unusedDecoration: number
  conditionLoss: number
  upgradeGain: number
  repairGain: number
  replacementGain: number
  isLimitedByCorpse: boolean
  isNegative: boolean
  isPerfect: boolean
  detail: GraveRatingResult | null
}

export interface GraveyardSummary {
  occupied: number
  totalRating: number
  graveTotal: number
  nonGraveTotal: number
  average: number
  best: number
  worst: number
  negativeCount: number
  perfectCount: number
  totalWastedDecoration: number
  improvementPotential: number
  repairPotential: number
  maxUnlockedDecoration: number
  computations: GraveComputation[]
}

export function prepareSyntheticCorpse(grave: SavedGrave): PreparationState | null {
  if (!grave.corpse) return null
  const prep = createAdvancedPreparation({
    parts: {},
    unresolved: {
      red: grave.corpse.signedRed,
      white: grave.corpse.signedWhite,
    },
    freshness: grave.corpse.freshness,
    resources: createEmptyResources(),
  })
  prep.corpse.greenSkullsOverride = grave.corpse.greenSkullsOverride
  return prep
}

export function computeSavedGrave(grave: SavedGrave, settings: AppSettings): GraveComputation {
  const maxUnlockedDecoration = maxDecorationForUnlocked(
    settings.unlockedDecorationIds,
    settings.dlc,
  )
  if (grave.status === 'marked') {
    return {
      grave,
      rating: 0,
      maxRating: 0,
      repairedRating: 0,
      usableWhite: 0,
      displayedRed: 0,
      totalWhite: 0,
      effectiveDecoration: 0,
      decorationNeeded: 0,
      unusedDecoration: 0,
      conditionLoss: 0,
      upgradeGain: 0,
      repairGain: 0,
      replacementGain: 0,
      isLimitedByCorpse: false,
      isNegative: false,
      isPerfect: false,
      detail: null,
    }
  }
  if (grave.status === 'dugEmpty' || !grave.corpse) {
    return {
      grave,
      rating: -2,
      maxRating: 0,
      repairedRating: -2,
      usableWhite: 0,
      displayedRed: 0,
      totalWhite: 0,
      effectiveDecoration: 0,
      decorationNeeded: 0,
      unusedDecoration: 0,
      conditionLoss: 0,
      upgradeGain: 0,
      repairGain: 0,
      replacementGain: 0,
      isLimitedByCorpse: true,
      isNegative: true,
      isPerfect: false,
      detail: null,
    }
  }
  const prep = prepareSyntheticCorpse(grave)
  if (!prep) {
    throw new Error('Grave corpse preparation could not be created')
  }
  const metrics = calculateCorpseMetrics(prep.corpse)
  const detail = calculateGraveRating(prep, grave.decorations, maxUnlockedDecoration)
  const upgradeGain = Math.max(0, detail.maxRatingWithUnlockedDecorations - detail.graveRating)
  const repairGain = Math.max(0, detail.maxRatingWithCurrentDecorations - detail.graveRating)
  const replacementCapacity = detail.effectiveDecoration
  const replacementGain = Math.max(0, replacementCapacity - detail.graveRating)
  const isLimitedByCorpse =
    detail.unusedDecoration > 0 ||
    (detail.usableWhite <= detail.effectiveDecoration - detail.displayedRed &&
      detail.usableWhite < maxUnlockedDecoration)
  return {
    grave,
    rating: detail.graveRating,
    maxRating: detail.maxRatingWithUnlockedDecorations,
    repairedRating: detail.maxRatingWithCurrentDecorations,
    usableWhite: detail.usableWhite,
    displayedRed: detail.displayedRed,
    totalWhite: metrics.totalWhite,
    effectiveDecoration: detail.effectiveDecoration,
    decorationNeeded: detail.decorationNeededForFullPotential,
    unusedDecoration: detail.unusedDecoration,
    conditionLoss: detail.conditionLoss,
    upgradeGain,
    repairGain,
    replacementGain,
    isLimitedByCorpse,
    isNegative: detail.graveRating < 0,
    isPerfect:
      maxUnlockedDecoration > 0 &&
      detail.graveRating >= maxUnlockedDecoration &&
      detail.displayedRed === 0,
    detail,
  }
}

export function computeGraveyardSummary(
  graves: SavedGrave[],
  nonGraveEntries: NonGraveEntry[],
  settings: AppSettings,
): GraveyardSummary {
  const computations = graves.map((grave) => computeSavedGrave(grave, settings))
  const graveTotal = computations.reduce((total, entry) => total + entry.rating, 0)
  const nonGraveTotal = nonGraveEntries.reduce((total, entry) => total + entry.rating, 0)
  const occupied = computations.filter((entry) => entry.grave.status === 'buried').length
  const ratings = computations.map((entry) => entry.rating)
  const maxUnlockedDecoration = maxDecorationForUnlocked(
    settings.unlockedDecorationIds,
    settings.dlc,
  )
  return {
    occupied,
    totalRating: graveTotal + nonGraveTotal,
    graveTotal,
    nonGraveTotal,
    average:
      occupied > 0
        ? computations
            .filter((entry) => entry.grave.status === 'buried')
            .reduce((total, entry) => total + entry.rating, 0) / occupied
        : 0,
    best: ratings.length > 0 ? Math.max(...ratings) : 0,
    worst: ratings.length > 0 ? Math.min(...ratings) : 0,
    negativeCount: computations.filter((entry) => entry.rating < 0).length,
    perfectCount: computations.filter((entry) => entry.isPerfect).length,
    totalWastedDecoration: computations.reduce((total, entry) => total + entry.unusedDecoration, 0),
    improvementPotential: computations.reduce((total, entry) => total + entry.upgradeGain, 0),
    repairPotential: computations.reduce((total, entry) => total + entry.repairGain, 0),
    maxUnlockedDecoration,
    computations,
  }
}

export interface GraveyardRecommendation {
  id: string
  graveId: string
  kind: 'replace' | 'repair' | 'upgrade' | 'waste' | 'negative'
  title: string
  detail: string
  gain: number
  priority: number
}

export function graveyardRecommendations(
  summary: GraveyardSummary,
  limit = 5,
): GraveyardRecommendation[] {
  const recommendations: GraveyardRecommendation[] = []
  for (const entry of summary.computations) {
    if (entry.grave.status !== 'buried' || !entry.detail) {
      if (entry.isNegative) {
        recommendations.push({
          id: `${entry.grave.id}-negative`,
          graveId: entry.grave.id,
          kind: 'negative',
          title: `Fill ${entry.grave.name} or leave it marked`,
          detail:
            'This plot currently contributes -2. Bury a prepared corpse or restore it to a marked state.',
          gain: 2,
          priority: 90,
        })
      }
      continue
    }
    if (entry.rating < 0) {
      recommendations.push({
        id: `${entry.grave.id}-negative`,
        graveId: entry.grave.id,
        kind: 'negative',
        title: `Fix negative grave: ${entry.grave.name}`,
        detail: `Current contribution ${entry.rating}. Replace the corpse, remove red skulls or add decoration before worrying about long-term upgrades.`,
        gain: Math.abs(entry.rating),
        priority: 100,
      })
    }
    if (entry.conditionLoss > 0 && entry.repairGain > 0) {
      recommendations.push({
        id: `${entry.grave.id}-repair`,
        graveId: entry.grave.id,
        kind: 'repair',
        title: `Repair ${entry.grave.name}`,
        detail: `Restoring the headstone and fence condition would add +${entry.repairGain} grave rating without changing the corpse.`,
        gain: entry.repairGain,
        priority: 85,
      })
    }
    if (entry.upgradeGain > 0 && entry.unusedDecoration === 0) {
      recommendations.push({
        id: `${entry.grave.id}-upgrade`,
        graveId: entry.grave.id,
        kind: 'upgrade',
        title: `Upgrade decorations on ${entry.grave.name}`,
        detail: `A stronger decoration set would add up to +${entry.upgradeGain}, limited by the corpse's usable white skulls.`,
        gain: entry.upgradeGain,
        priority: 60,
      })
    }
    if (entry.unusedDecoration > 0 && entry.isLimitedByCorpse) {
      recommendations.push({
        id: `${entry.grave.id}-waste`,
        graveId: entry.grave.id,
        kind: 'waste',
        title: `Corpse limits ${entry.grave.name}`,
        detail: `${entry.unusedDecoration} decoration point${entry.unusedDecoration === 1 ? '' : 's'} cannot be used. Replacing this corpse could free up +${entry.replacementGain} grave contribution.`,
        gain: entry.replacementGain,
        priority: 70,
      })
    }
    if (entry.replacementGain > entry.upgradeGain && entry.replacementGain > 0) {
      recommendations.push({
        id: `${entry.grave.id}-replace`,
        graveId: entry.grave.id,
        kind: 'replace',
        title: `Replace the corpse in ${entry.grave.name} first`,
        detail: `With the decoration currently effective (${entry.effectiveDecoration}), a corpse with enough white skulls and no red could add up to +${entry.replacementGain}. Repairing damaged decoration is a separate improvement.`,
        gain: entry.replacementGain,
        priority: entry.isLimitedByCorpse ? 75 : 45,
      })
    }
  }
  return recommendations.sort((a, b) => b.priority - a.priority || b.gain - a.gain).slice(0, limit)
}

export function hypotheticalGraveTotal(
  summary: GraveyardSummary,
  graveId: string,
  replacementRating: number,
): { oldRating: number; newTotal: number; delta: number } {
  const entry = summary.computations.find((candidate) => candidate.grave.id === graveId)
  const oldRating = entry?.rating ?? 0
  return {
    oldRating,
    newTotal: summary.totalRating - oldRating + replacementRating,
    delta: replacementRating - oldRating,
  }
}
