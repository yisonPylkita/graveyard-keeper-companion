import { describe, expect, it } from 'vitest'
import {
  calculateCorpseMetrics,
  calculateSignedSkulls,
  createAdvancedPreparation,
  createOrgan,
  createQuickPreparation,
} from './corpse'
import { applyAction, validateAction } from './actions'
import { enhancementEligibility, enhancementStepCost, enhancementTotalCost } from './enhancement'

describe('Better Save Soul organ enhancement', () => {
  it('uses max(0, current) + 2 as the step cost', () => {
    expect(enhancementStepCost(-2)).toBe(2)
    expect(enhancementStepCost(-1)).toBe(2)
    expect(enhancementStepCost(0)).toBe(2)
    expect(enhancementStepCost(1)).toBe(3)
    expect(enhancementStepCost(2)).toBe(4)
  })

  it('costs 11 shards to take blood white from -1 to +3', () => {
    expect(enhancementTotalCost(-1, 3)).toBe(11)
    expect(enhancementTotalCost(1, 3)).toBe(7)
    expect(enhancementTotalCost(-1, 0)).toBe(2)
    expect(enhancementTotalCost(2, 3)).toBe(4)
  })

  it('costs 36 shards to raise the four standard enhanceable parts to +3 white', () => {
    expect(enhancementTotalCost(-1, 3) + enhancementTotalCost(-1, 3) + 7 + 7).toBe(36)
  })

  it('rejects dark organs, skulls and bones', () => {
    expect(
      enhancementEligibility({ family: 'brain', red: 4, white: 1, dark: true }, 'white', true)
        .eligible,
    ).toBe(false)
    expect(
      enhancementEligibility({ family: 'skull', red: -1, white: 0, dark: false }, 'white', true)
        .eligible,
    ).toBe(false)
    expect(
      enhancementEligibility({ family: 'bone', red: 0, white: 0, dark: false }, 'white', true)
        .eligible,
    ).toBe(false)
  })

  it('rejects enhancement when Better Save Soul is disabled', () => {
    const eligibility = enhancementEligibility(
      { family: 'blood', red: 1, white: -1, dark: false },
      'white',
      false,
    )
    expect(eligibility.eligible).toBe(false)
    expect(eligibility.reason).toContain('Better Save Soul')
  })

  it('applies enhancement to a tray organ and consumes shards once', () => {
    let state = createQuickPreparation({ signedRed: 4, signedWhite: 5, freshness: 100 })
    state.resources.sinShards = 11
    const extracted = applyAction(state, { type: 'extract', family: 'blood' })
    const blood = extracted.tray.find((organ) => organ.family === 'blood')
    if (!blood) throw new Error('blood missing')
    const validation = validateAction(
      extracted,
      { type: 'enhance', organId: blood.id, colour: 'white', target: 3 },
      { betterSaveSoul: true },
    )
    expect(validation.valid).toBe(true)
    state = applyAction(
      extracted,
      { type: 'enhance', organId: blood.id, colour: 'white', target: 3 },
      { betterSaveSoul: true },
    )
    expect(state.resources.sinShards).toBe(0)
    expect(state.tray.find((organ) => organ.id === blood.id)?.white).toBe(3)
  })

  it('cannot consume the same shards twice', () => {
    let state = createQuickPreparation({ signedRed: 4, signedWhite: 5, freshness: 100 })
    state.resources.sinShards = 5
    const extracted = applyAction(state, { type: 'extract', family: 'blood' })
    const blood = extracted.tray.find((organ) => organ.family === 'blood')
    if (!blood) throw new Error('blood missing')
    state = applyAction(
      extracted,
      { type: 'enhance', organId: blood.id, colour: 'white', target: 0 },
      { betterSaveSoul: true },
    )
    state = applyAction(
      state,
      { type: 'enhance', organId: blood.id, colour: 'white', target: 1 },
      { betterSaveSoul: true },
    )
    expect(state.resources.sinShards).toBe(1)
    const third = validateAction(
      state,
      { type: 'enhance', organId: blood.id, colour: 'white', target: 2 },
      { betterSaveSoul: true },
    )
    expect(third.valid).toBe(false)
    expect(third.reason).toContain('3 Sin Shards')
  })
})

describe('perfect 26-white-skull assembly', () => {
  it('builds 21 white skulls from seven enhanced parts and reaches 26 after four injections', () => {
    let state = createAdvancedPreparation({
      parts: {
        skull: createOrgan({ family: 'skull', red: -1, white: 0 }),
        bone: createOrgan({ family: 'bone', red: 0, white: 0 }),
        flesh: createOrgan({ family: 'flesh', red: 0, white: 3 }),
        skin: createOrgan({ family: 'skin', red: -1, white: 3 }),
        blood: createOrgan({ family: 'blood', red: 1, white: 3 }),
        fat: createOrgan({ family: 'fat', red: 1, white: 3 }),
        heart: createOrgan({ family: 'heart', red: 0, white: 3 }),
        brain: createOrgan({ family: 'brain', red: 0, white: 3 }),
        intestines: createOrgan({ family: 'intestines', red: 2, white: 3 }),
      },
    })
    expect(calculateSignedSkulls(state.corpse)).toEqual({ red: 2, white: 21 })

    for (const injectionId of ['lye', 'glue', 'silver', 'gold'] as const) {
      const validation = validateAction(state, { type: 'applyInjection', injectionId })
      expect(validation.valid, validation.reason ?? undefined).toBe(true)
      state = applyAction(state, { type: 'applyInjection', injectionId })
    }

    const metrics = calculateCorpseMetrics(state.corpse)
    expect(calculateSignedSkulls(state.corpse)).toEqual({ red: 0, white: 26 })
    expect(metrics.displayedRed).toBe(0)
    expect(metrics.totalWhite).toBe(26)
    expect(metrics.freshness.usableWhite).toBe(26)
  })

  it('can use a 0-red starting assembly with Dark to enable Gold', () => {
    let state = createAdvancedPreparation({
      parts: {
        skull: createOrgan({ family: 'skull', red: -1, white: 0 }),
        bone: createOrgan({ family: 'bone', red: 0, white: 0 }),
        flesh: createOrgan({ family: 'flesh', red: 0, white: 3 }),
        skin: createOrgan({ family: 'skin', red: -1, white: 3 }),
        blood: createOrgan({ family: 'blood', red: 1, white: 3 }),
        fat: createOrgan({ family: 'fat', red: 1, white: 3 }),
        heart: createOrgan({ family: 'heart', red: 0, white: 3 }),
        brain: createOrgan({ family: 'brain', red: 0, white: 3 }),
        intestines: createOrgan({ family: 'intestines', red: 0, white: 3 }),
      },
    })
    expect(calculateSignedSkulls(state.corpse)).toEqual({ red: 0, white: 21 })
    state = applyAction(state, { type: 'applyInjection', injectionId: 'dark' })
    state = applyAction(state, { type: 'applyInjection', injectionId: 'lye' })
    state = applyAction(state, { type: 'applyInjection', injectionId: 'glue' })
    state = applyAction(state, { type: 'applyInjection', injectionId: 'silver' })
    state = applyAction(state, { type: 'applyInjection', injectionId: 'gold' })
    expect(calculateSignedSkulls(state.corpse)).toEqual({ red: 0, white: 26 })
    expect(calculateCorpseMetrics(state.corpse).displayedRed).toBe(0)
  })
})
