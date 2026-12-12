import { calculateCorpseMetrics } from './corpse'
import type { CorpseState } from './types'
import { roundHalfEven } from './utils'

export interface ZombieMetrics {
  totalWhite: number
  displayedRed: number
  efficiencyFraction: number
  efficiencyPercent: number
  gameRoundedPercent: number
  resurrectionEligible: boolean
  freshness: number
}

export function calculateZombieMetrics(corpse: CorpseState): ZombieMetrics {
  const metrics = calculateCorpseMetrics(corpse)
  const effectiveWhite = Math.max(1, metrics.totalWhite)
  const fraction = effectiveWhite / 40
  return {
    totalWhite: metrics.totalWhite,
    displayedRed: metrics.displayedRed,
    efficiencyFraction: fraction,
    efficiencyPercent: fraction * 100,
    gameRoundedPercent: roundHalfEven(fraction * 100),
    resurrectionEligible: metrics.freshness.resurrectionEligible,
    freshness: metrics.freshness.freshness,
  }
}

export function estimatedProductionSeconds(
  basePlayerSeconds: number,
  efficiencyPercent: number,
): number | null {
  if (basePlayerSeconds <= 0 || efficiencyPercent <= 0) return null
  return (basePlayerSeconds * 100) / efficiencyPercent
}

export function relativeTimeMultiplier(efficiencyPercent: number): number | null {
  if (efficiencyPercent <= 0) return null
  return 100 / efficiencyPercent
}
