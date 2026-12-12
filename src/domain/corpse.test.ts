import { describe, expect, it } from 'vitest'
import {
  calculateCorpseMetrics,
  calculateFreshness,
  calculateSignedSkulls,
  createAdvancedPreparation,
  createOrgan,
  createQuickPreparation,
} from './corpse'
import { applyAction, validateAction } from './actions'
import type { PreparationState } from './types'

function quick(signedRed: number, signedWhite: number, freshness = 100): PreparationState {
  return createQuickPreparation({ signedRed, signedWhite, freshness })
}

describe('freshness and usable white skulls', () => {
  const cases: Array<[number, number, number, number]> = [
    [2, 100, 2, 0],
    [2, 95, 2, 0],
    [2, 91, 2, 0],
    [2, 90, 1, 1],
    [2, 89.9, 1, 1],
    [2, 50, 1, 1],
    [10, 80, 8, 2],
    [10, 90, 9, 1],
    [10, 90.01, 10, 0],
  ]

  it.each(cases)(
    'maps %i white skulls at %f freshness to %i usable and %i lost',
    (white, freshness, usable, lost) => {
      const corpse = createAdvancedPreparation({
        parts: {},
        unresolved: { red: 0, white },
        freshness,
      }).corpse
      const result = calculateFreshness(corpse, white)
      expect(result.usableWhite).toBe(usable)
      expect(result.lostWhite).toBe(lost)
      expect(result.greenSkulls).toBe(lost)
    },
  )

  it('uses manual green skulls without applying decay twice', () => {
    const state = quick(0, 5, 50)
    state.corpse.greenSkullsOverride = 1
    const metrics = calculateCorpseMetrics(state.corpse)
    expect(metrics.freshness.usableWhite).toBe(4)
    expect(metrics.freshness.greenSkulls).toBe(1)
    expect(metrics.freshness.manualOverride).toBe(true)
  })

  it('keeps resurrection eligibility on raw freshness, separate from burial decay', () => {
    const at90 = quick(0, 5, 90)
    expect(calculateCorpseMetrics(at90.corpse).freshness.resurrectionEligible).toBe(true)
    const below = quick(0, 5, 89.99)
    expect(calculateCorpseMetrics(below.corpse).freshness.resurrectionEligible).toBe(false)
  })

  it('restores 50 freshness points, caps at 100 and halves the decay multiplier', () => {
    const state = quick(0, 5, 40)
    const restored = applyAction(state, { type: 'applyInjection', injectionId: 'restore' })
    expect(restored.corpse.freshness).toBe(90)
    expect(restored.corpse.decayMultiplier).toBe(0.5)
    const nearFull = applyAction(quick(0, 5, 80), {
      type: 'applyInjection',
      injectionId: 'restore',
    })
    expect(nearFull.corpse.freshness).toBe(100)
  })

  it('marks preservative as halting future decay without changing freshness', () => {
    const state = quick(0, 5, 72)
    const preserved = applyAction(state, {
      type: 'applyInjection',
      injectionId: 'preservative',
    })
    expect(preserved.corpse.freshness).toBe(72)
    expect(preserved.corpse.preserved).toBe(true)
    expect(preserved.corpse.decayMultiplier).toBe(0)
  })
})

describe('signed skull arithmetic', () => {
  it('keeps -2 signed red after Lye and displays zero red', () => {
    const state = createAdvancedPreparation({
      parts: {},
      unresolved: { red: -2, white: 2 },
    })
    const next = applyAction(state, { type: 'applyInjection', injectionId: 'lye' })
    expect(calculateSignedSkulls(next.corpse).red).toBe(-1)
    expect(calculateCorpseMetrics(next.corpse).displayedRed).toBe(0)
  })

  it('does not clamp signed white when a part removal pushes it below zero', () => {
    const withSkin = createAdvancedPreparation({
      parts: {
        skin: createOrgan({ family: 'skin', red: -1, white: 1 }),
      },
      unresolved: { red: 0, white: -1 },
    })
    expect(calculateSignedSkulls(withSkin.corpse)).toEqual({ red: -1, white: 0 })
    const removed = applyAction(withSkin, { type: 'extract', family: 'skin' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 0, white: -1 })
    expect(calculateCorpseMetrics(removed.corpse).totalWhite).toBe(0)
  })
})

describe('autopsy contributions', () => {
  it('removes standard blood for -1 red and +1 white, and reinserts it in reverse', () => {
    const state = quick(4, 5)
    const removed = applyAction(state, { type: 'extract', family: 'blood' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 3, white: 6 })
    const blood = removed.tray.find((organ) => organ.family === 'blood')
    expect(blood).toBeDefined()
    const reinserted = applyAction(removed, { type: 'insert', organId: blood?.id ?? '' })
    expect(calculateSignedSkulls(reinserted.corpse)).toEqual({ red: 4, white: 5 })
  })

  it('removes standard fat for -1 red and +1 white', () => {
    const removed = applyAction(quick(4, 5), { type: 'extract', family: 'fat' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 3, white: 6 })
  })

  it('removes skull for +1 red only', () => {
    const removed = applyAction(quick(4, 5), { type: 'extract', family: 'skull' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 5, white: 5 })
  })

  it('removes skin for +1 red and -1 white', () => {
    const removed = applyAction(quick(4, 5), { type: 'extract', family: 'skin' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 5, white: 4 })
  })

  it('removes flesh for -1 white only', () => {
    const removed = applyAction(quick(4, 5), { type: 'extract', family: 'flesh' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 4, white: 4 })
  })

  it('removes bone without changing skulls', () => {
    const removed = applyAction(quick(4, 5), { type: 'extract', family: 'bone' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 4, white: 5 })
  })

  it('subtracts a dark organ’s +4 red / +1 white contribution', () => {
    const state = createAdvancedPreparation({
      parts: {
        brain: createOrgan({ family: 'brain', red: 4, white: 1, dark: true }),
      },
    })
    const removed = applyAction(state, { type: 'extract', family: 'brain' })
    expect(calculateSignedSkulls(removed.corpse)).toEqual({ red: 0, white: 0 })
    expect(removed.tray[0]?.dark).toBe(true)
  })

  it('records surgical mistakes as +1 red and -1 white, not as an organ', () => {
    const state = applyAction(quick(4, 5), { type: 'recordMistake' })
    expect(calculateSignedSkulls(state.corpse)).toEqual({ red: 5, white: 4 })
    expect(state.tray).toHaveLength(0)
    expect(state.corpse.surgicalMistakes).toBe(1)
  })

  it('uses actual enhanced organ contributions when reinserted', () => {
    const state = createQuickPreparation({
      signedRed: 4,
      signedWhite: 5,
      freshness: 100,
    })
    const extracted = applyAction(state, { type: 'extract', family: 'blood' })
    const blood = extracted.tray.find((organ) => organ.family === 'blood')
    if (!blood) throw new Error('blood missing')
    blood.white = 3
    blood.red = 1
    const inserted = applyAction(extracted, { type: 'insert', organId: blood.id })
    expect(calculateSignedSkulls(inserted.corpse)).toEqual({ red: 4, white: 9 })
  })
})

describe('body part validation', () => {
  it('rejects extracting a part that is absent', () => {
    const state = createAdvancedPreparation({ parts: {} })
    const validation = validateAction(state, { type: 'extract', family: 'blood' })
    expect(validation.valid).toBe(false)
    expect(validation.reason).toContain('not present')
  })

  it('rejects duplicate organ family insertion while occupied', () => {
    const state = createQuickPreparation({
      signedRed: 4,
      signedWhite: 5,
      freshness: 100,
    })
    const extracted = applyAction(state, { type: 'extract', family: 'blood' })
    const blood = extracted.tray.find((organ) => organ.family === 'blood')
    const inserted = applyAction(extracted, { type: 'insert', organId: blood?.id ?? '' })
    const duplicate = createAdvancedPreparation({
      parts: { ...inserted.corpse.parts },
      tray: [createOrgan({ family: 'blood', red: -2, white: 5 })],
    })
    const validation = validateAction(duplicate, {
      type: 'insert',
      organId: duplicate.tray[0]?.id ?? '',
    })
    expect(validation.valid).toBe(false)
    expect(validation.reason).toContain('occupied')
  })
})
