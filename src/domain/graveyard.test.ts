import { describe, expect, it } from 'vitest'
import { createAdvancedPreparation, createQuickPreparation, calculateCorpseMetrics } from './corpse'
import { calculateGraveRating } from './graveyard'
import type { DecorationConfiguration, PreparationState } from './types'

function prepWith(red: number, white: number, freshness = 100): PreparationState {
  return createAdvancedPreparation({
    parts: {},
    unresolved: { red, white },
    freshness,
  })
}

function decoration(
  headstoneId: string,
  fenceId = '',
  headstoneCondition = 100,
  fenceCondition = 100,
  priestessRing = false,
): DecorationConfiguration {
  return {
    headstoneId,
    fenceId,
    headstoneCondition,
    fenceCondition,
    priestessRing,
  }
}

describe('grave scoring', () => {
  const cases: Array<[number, number, number]> = [
    [0, -2, 0],
    [1, -1, 1],
    [2, 0, 2],
    [3, 1, 3],
    [4, 2, 4],
    [7, 5, 7],
    [12, 5, 12],
  ]

  it.each(cases)('scores a 2-red / 5-white corpse with %i decoration', (points, expected, max) => {
    const headstone =
      points === 0
        ? ''
        : points === 1
          ? 'wooden-marker'
          : points === 2
            ? 'gravestone'
            : points === 3
              ? 'stone-cross'
              : points === 4
                ? 'stone-cross-ii'
                : points === 7
                  ? 'marble-sculpture'
                  : 'stone-sculpture-vi'
    const result = calculateGraveRating(prepWith(2, 5), decoration(headstone), max)
    expect(result.effectiveDecoration).toBe(points)
    expect(result.graveRating).toBe(expected)
  })

  it('does not grant positive points for hidden negative red skulls', () => {
    const state = prepWith(-2, 4)
    const metrics = calculateCorpseMetrics(state.corpse)
    expect(metrics.signedRed).toBe(-2)
    expect(metrics.displayedRed).toBe(0)
    expect(calculateGraveRating(state, decoration(''), 12).graveRating).toBe(0)
  })

  it('reduces decoration quality by condition and floors the combined total', () => {
    const state = prepWith(0, 4)
    const result = calculateGraveRating(
      state,
      decoration('marble-cross', 'marble-grave-fence-ii', 30, 30),
      12,
    )
    expect(result.rawDecoration).toBe(3)
    expect(result.effectiveDecoration).toBe(3)
    expect(result.graveRating).toBe(3)
  })

  it('applies the Priestess’ Ring as one extra decoration point', () => {
    const state = prepWith(0, 4)
    const result = calculateGraveRating(state, decoration('stone-cross-ii', '', 100, 100, true), 12)
    expect(result.effectiveDecoration).toBe(5)
    expect(result.graveRating).toBe(4)
  })

  it('reports wasted decoration beyond the corpse potential', () => {
    const state = prepWith(2, 5)
    const result = calculateGraveRating(state, decoration('stone-sculpture-vi'), 12)
    expect(result.decorationNeededForFullPotential).toBe(7)
    expect(result.unusedDecoration).toBe(5)
    expect(result.graveRating).toBe(5)
  })

  it('limits the rating by both usable white and the decoration maximum', () => {
    const state = prepWith(2, 5)
    const result = calculateGraveRating(state, decoration('stone-sculpture-vi'), 6)
    expect(result.maxRatingWithUnlockedDecorations).toBe(4)
    expect(result.usableWhite).toBe(5)
  })

  it('uses floor(white × effective freshness / 100) before scoring', () => {
    const state = prepWith(0, 10, 80)
    const result = calculateGraveRating(state, decoration('stone-sculpture-vi'), 12)
    expect(result.usableWhite).toBe(8)
    expect(result.graveRating).toBe(8)
  })
})

describe('quick preparation baseline', () => {
  it('preserves hidden signed balances while making current displayed totals match input', () => {
    const state = createQuickPreparation({
      signedRed: -2,
      signedWhite: 5,
      freshness: 100,
    })
    const metrics = calculateCorpseMetrics(state.corpse)
    expect(metrics.signedRed).toBe(-2)
    expect(metrics.displayedRed).toBe(0)
    expect(metrics.totalWhite).toBe(5)
  })

  it('keeps removed starting parts on the tray without changing current totals', () => {
    const state = createQuickPreparation({
      signedRed: 1,
      signedWhite: 6,
      freshness: 100,
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin'],
    })
    const metrics = calculateCorpseMetrics(state.corpse)
    expect(metrics.signedRed).toBe(1)
    expect(metrics.totalWhite).toBe(6)
    expect(state.tray.map((organ) => organ.family)).toEqual(['blood', 'fat'])
  })
})
