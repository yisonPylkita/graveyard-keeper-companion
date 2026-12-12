import { describe, expect, it } from 'vitest'
import { createAdvancedPreparation } from './corpse'
import {
  calculateZombieMetrics,
  estimatedProductionSeconds,
  relativeTimeMultiplier,
} from './zombies'

function zombie(white: number, red = 0, freshness = 100) {
  const state = createAdvancedPreparation({
    parts: {},
    unresolved: { red, white },
    freshness,
  })
  return calculateZombieMetrics(state.corpse)
}

describe('zombie efficiency', () => {
  it.each([
    [4, 10],
    [8, 20],
    [12, 30],
    [16, 40],
    [20, 50],
    [26, 65],
  ])('maps %i white skulls to %i%% efficiency', (white, expected) => {
    expect(zombie(white).efficiencyPercent).toBe(expected)
    expect(zombie(white).gameRoundedPercent).toBe(expected)
  })

  it('uses a minimum of one effective white skull', () => {
    expect(zombie(0).efficiencyPercent).toBe(2.5)
    expect(zombie(0).gameRoundedPercent).toBe(2)
    expect(zombie(1).gameRoundedPercent).toBe(2)
  })

  it('uses banker’s rounding for the in-game displayed percentage', () => {
    expect(zombie(25).efficiencyPercent).toBe(62.5)
    expect(zombie(25).gameRoundedPercent).toBe(62)
  })

  it('ignores red skulls for zombie efficiency', () => {
    expect(zombie(16, 20).efficiencyPercent).toBe(40)
  })

  it('keeps resurrection eligibility separate from efficiency', () => {
    expect(zombie(20, 0, 90).resurrectionEligible).toBe(true)
    expect(zombie(20, 0, 89.9).resurrectionEligible).toBe(false)
    expect(zombie(20, 0, 89.9).efficiencyPercent).toBe(50)
  })

  it('estimates production time inversely with efficiency', () => {
    expect(estimatedProductionSeconds(2, 10)).toBe(20)
    expect(estimatedProductionSeconds(2, 65)).toBeCloseTo(3.0769, 3)
    expect(relativeTimeMultiplier(10)).toBe(10)
    expect(relativeTimeMultiplier(65)).toBeCloseTo(1.5385, 3)
  })
})
