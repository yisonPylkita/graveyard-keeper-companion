import { describe, expect, it } from 'vitest'
import {
  calculateCorpseMetrics,
  calculateSignedSkulls,
  createAdvancedPreparation,
  createQuickPreparation,
} from './corpse'
import { applyAction, validateAction, type PreparationAction } from './actions'
import type { InjectionId, PreparationState } from './types'

function quick(red: number, white: number, freshness = 100): PreparationState {
  return createQuickPreparation({ signedRed: red, signedWhite: white, freshness })
}

function inject(state: PreparationState, injectionId: InjectionId): PreparationState {
  const action: PreparationAction = { type: 'applyInjection', injectionId }
  const validation = validateAction(state, action)
  if (!validation.valid) throw new Error(validation.reason ?? 'invalid injection')
  return applyAction(state, action)
}

describe('embalming legality', () => {
  it('blocks Gold below two displayed red skulls', () => {
    const validation = validateAction(quick(1, 5), {
      type: 'applyInjection',
      injectionId: 'gold',
    })
    expect(validation.valid).toBe(false)
    expect(validation.reason).toContain('remove 2 red')
  })

  it('blocks Silver below one displayed red skull', () => {
    const validation = validateAction(quick(0, 5), {
      type: 'applyInjection',
      injectionId: 'silver',
    })
    expect(validation.valid).toBe(false)
    expect(validation.reason).toContain('remove 1 red')
  })

  it('counts hidden negative red as zero for injection requirements', () => {
    const state = createAdvancedPreparation({
      parts: {},
      unresolved: { red: -2, white: 5 },
    })
    const validation = validateAction(state, {
      type: 'applyInjection',
      injectionId: 'gold',
    })
    expect(validation.valid).toBe(false)
  })

  it('allows Lye to enable Gold that was previously illegal', () => {
    const state = quick(1, 2)
    expect(validateAction(state, { type: 'applyInjection', injectionId: 'gold' }).valid).toBe(false)
    const lyed = inject(state, 'lye')
    expect(calculateSignedSkulls(lyed.corpse)).toEqual({ red: 2, white: 3 })
    expect(validateAction(lyed, { type: 'applyInjection', injectionId: 'gold' }).valid).toBe(true)
  })

  it('rejects a duplicate injection and respects existing injections', () => {
    const state = inject(quick(2, 5), 'lye')
    const duplicate = validateAction(state, { type: 'applyInjection', injectionId: 'lye' })
    expect(duplicate.valid).toBe(false)
    expect(duplicate.reason).toContain('already been applied')
    const duplicateAfterReplay = validateAction(state, {
      type: 'applyInjection',
      injectionId: 'lye',
    })
    expect(duplicateAfterReplay.valid).toBe(false)
  })

  it('requires both displayed colours for Acid', () => {
    expect(validateAction(quick(1, 0), { type: 'applyInjection', injectionId: 'acid' }).valid).toBe(
      false,
    )
    expect(validateAction(quick(0, 1), { type: 'applyInjection', injectionId: 'acid' }).valid).toBe(
      false,
    )
    expect(validateAction(quick(1, 1), { type: 'applyInjection', injectionId: 'acid' }).valid).toBe(
      true,
    )
  })

  it('rejects an injection when simulated stock is empty', () => {
    const state = quick(2, 5)
    state.resources.injections.lye = 0
    const validation = validateAction(state, { type: 'applyInjection', injectionId: 'lye' })
    expect(validation.valid).toBe(false)
    expect(validation.reason).toContain('No Lye injection')
  })

  it('applies the effect only once and consumes one stock item', () => {
    const state = quick(2, 5)
    const before = state.resources.injections.lye
    const lyed = inject(state, 'lye')
    expect(lyed.resources.injections.lye).toBe(before - 1)
    expect(calculateSignedSkulls(lyed.corpse)).toEqual({ red: 3, white: 6 })
  })
})

describe('standard 12-white-skull regression', () => {
  it('reaches 0 red and 12 white using the documented injection and extraction order', () => {
    let state = quick(4, 5)
    const steps: PreparationAction[] = [
      { type: 'applyInjection', injectionId: 'lye' },
      { type: 'applyInjection', injectionId: 'glue' },
      { type: 'applyInjection', injectionId: 'silver' },
      { type: 'applyInjection', injectionId: 'gold' },
      { type: 'extract', family: 'blood' },
      { type: 'extract', family: 'fat' },
    ]
    const snapshots: Array<{ red: number; white: number }> = [calculateSignedSkulls(state.corpse)]
    for (const step of steps) {
      const validation = validateAction(state, step)
      expect(validation.valid, validation.reason ?? undefined).toBe(true)
      state = applyAction(state, step)
      snapshots.push(calculateSignedSkulls(state.corpse))
    }
    expect(snapshots).toEqual([
      { red: 4, white: 5 },
      { red: 5, white: 6 },
      { red: 5, white: 7 },
      { red: 4, white: 8 },
      { red: 2, white: 10 },
      { red: 1, white: 11 },
      { red: 0, white: 12 },
    ])
    expect(calculateCorpseMetrics(state.corpse).displayedRed).toBe(0)
    expect(calculateCorpseMetrics(state.corpse).totalWhite).toBe(12)
    expect(state.corpse.injections).toEqual(['lye', 'glue', 'silver', 'gold'])
  })

  it('does not accept an injection plan in an illegal order', () => {
    const state = quick(1, 2)
    const goldFirst = validateAction(state, {
      type: 'applyInjection',
      injectionId: 'gold',
    })
    expect(goldFirst.valid).toBe(false)
    const afterLye = inject(state, 'lye')
    expect(calculateSignedSkulls(afterLye.corpse)).toEqual({ red: 2, white: 3 })
    const goldAfterLye = validateAction(afterLye, {
      type: 'applyInjection',
      injectionId: 'gold',
    })
    expect(goldAfterLye.valid).toBe(true)
  })
})
