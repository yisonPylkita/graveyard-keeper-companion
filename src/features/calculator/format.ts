import type { CorpseMetrics, FreshnessResult, SkullBalance } from '../../domain/types'

export function formatPercent(value: number, decimals = 0): string {
  return `${value.toFixed(decimals)}%`
}

export function formatSkullPair(skulls: SkullBalance): string {
  const red = Math.max(0, skulls.red)
  const white = Math.max(0, skulls.white)
  return `${red} red / ${white} white`
}

export function formatFreshness(freshness: FreshnessResult): string {
  return `${Math.round(freshness.freshness)}%`
}

export function fullnessPercent(metrics: CorpseMetrics, maxDecoration: number): number {
  if (maxDecoration <= 0) return 0
  return Math.max(0, Math.min(100, (metrics.freshness.usableWhite / maxDecoration) * 100))
}

export function describeSigned(metrics: CorpseMetrics): string {
  return `signed ${metrics.signedRed} red / ${metrics.signedWhite} white`
}
