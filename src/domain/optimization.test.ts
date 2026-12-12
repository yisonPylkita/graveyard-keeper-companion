import { describe, expect, it } from 'vitest'
import { applyAction, validateAction } from './actions'
import {
  calculateCorpseMetrics,
  calculateSignedSkulls,
  createAdvancedPreparation,
  createOrgan,
  createQuickPreparation,
} from './corpse'
import {
  applyOptimizationPlan,
  DEFAULT_OPTIMIZATION_CONSTRAINTS,
  optimizePreparation,
  planSignature,
  type OptimizationConstraints,
} from './optimization'
import type { DecorationConfiguration, PreparationState } from './types'

const decoration: DecorationConfiguration = {
  headstoneId: 'stone-sculpture-vi',
  fenceId: '',
  headstoneCondition: 100,
  fenceCondition: 100,
  priestessRing: false,
}

const constraints: OptimizationConstraints = {
  ...DEFAULT_OPTIMIZATION_CONSTRAINTS,
  decorationConfig: decoration,
  unlockedDecorationMax: 12,
  maxStates: 80_000,
  timeLimitMs: 5_000,
}

function quick(red: number, white: number, freshness = 100): PreparationState {
  return createQuickPreparation({ signedRed: red, signedWhite: white, freshness })
}

function expectLegalReplay(
  initial: PreparationState,
  planSteps: ReturnType<typeof optimizePreparation>['plan']['steps'],
) {
  let state = initial
  for (const step of planSteps) {
    const validation = validateAction(state, step.action, { betterSaveSoul: true })
    expect(validation.valid, validation.reason ?? undefined).toBe(true)
    state = applyAction(state, step.action, { betterSaveSoul: true })
  }
  return state
}

describe('optimization engine', () => {
  it('finds a legal, executable plan for the standard 4-red / 5-white corpse', () => {
    const initial = quick(4, 5)
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
    })
    expect(result.plan.steps.length).toBeGreaterThan(0)
    expect(result.plan.final.maxGraveRating).toBeGreaterThanOrEqual(12)
    const finalState = expectLegalReplay(initial, result.plan.steps)
    expect(calculateSignedSkulls(finalState.corpse)).toEqual(
      calculateSignedSkulls(result.plan.finalState.corpse),
    )
    expect(result.proven || result.limitsHit).toBe(true)
    const injections = result.plan.steps
      .filter((step) => step.action.type === 'applyInjection')
      .map((step) => (step.action.type === 'applyInjection' ? step.action.injectionId : ''))
    expect(new Set(injections).size).toBe(injections.length)
  })

  it('reaches a 7-white target using the cheapest relative operations', () => {
    const initial = quick(2, 5)
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'target-white',
      target: 7,
      decorationConfig: {
        headstoneId: '',
        fenceId: '',
        headstoneCondition: 100,
        fenceCondition: 100,
        priestessRing: false,
      },
    })
    expect(result.plan.final.totalWhite).toBeGreaterThanOrEqual(7)
    expect(result.plan.steps).toHaveLength(2)
    expect(result.plan.steps.map((step) => step.action.type)).toEqual(['extract', 'extract'])
    expect(result.plan.resourceUsage.relativeCost).toBe(2)
  })

  it('reaches a target grave rating with a cheap extraction plan', () => {
    const initial = quick(2, 5)
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'target-grave',
      target: 7,
      allowEnhancements: false,
    })
    expect(result.plan.final.graveRating).toBeGreaterThanOrEqual(7)
    expect(result.plan.resourceUsage.relativeCost).toBeLessThanOrEqual(2)
    expect(
      result.plan.steps.every(
        (step) =>
          step.action.type === 'extract' &&
          (step.action.family === 'blood' || step.action.family === 'fat'),
      ),
    ).toBe(true)
  })

  it('honours a no-Gold constraint', () => {
    const initial = quick(4, 5)
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
      allowGold: false,
    })
    expect(
      result.plan.steps.some(
        (step) => step.action.type === 'applyInjection' && step.action.injectionId === 'gold',
      ),
    ).toBe(false)
    expect(result.plan.final.maxGraveRating).toBeGreaterThanOrEqual(10)
  })

  it('does not exceed injection stock', () => {
    const initial = quick(4, 5)
    initial.resources.injections.gold = 0
    initial.resources.injections.silver = 0
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
    })
    expect(
      result.plan.steps.some(
        (step) =>
          step.action.type === 'applyInjection' &&
          (step.action.injectionId === 'gold' || step.action.injectionId === 'silver'),
      ),
    ).toBe(false)
  })

  it('is deterministic for equivalent inputs', () => {
    const first = optimizePreparation(quick(4, 5), {
      ...constraints,
      objective: 'burial-max',
    })
    const second = optimizePreparation(quick(4, 5), {
      ...constraints,
      objective: 'burial-max',
    })
    expect(planSignature(first.plan)).toBe(planSignature(second.plan))
    expect(first.plan.final.metric).toBe(second.plan.final.metric)
  })

  it('replays a plan into the same final skulls as the reported result', () => {
    const initial = quick(4, 5)
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
    })
    const applied = applyOptimizationPlan(initial, result.plan, { betterSaveSoul: true })
    expect(applied.error).toBeNull()
    const metrics = calculateCorpseMetrics(applied.state.corpse)
    expect(metrics.signedRed).toBe(result.plan.final.signedRed)
    expect(metrics.signedWhite).toBe(result.plan.final.signedWhite)
    expect(metrics.freshness.usableWhite).toBe(result.plan.final.usableWhite)
  })

  it('labels time or state limited searches as best-found', () => {
    const result = optimizePreparation(quick(4, 5), {
      ...constraints,
      objective: 'burial-max',
      unlockedDecorationMax: 26,
      maxStates: 8,
      timeLimitMs: 1,
    })
    expect(result.limitsHit).toBe(true)
    expect(result.proven).toBe(false)
    expect(result.plan.status).toBe('best-found')
    expect(result.notes.join(' ')).toContain('not a proof')
  })

  it('passes plans with organ enhancement through legal replay', () => {
    const initial = quick(4, 6)
    initial.resources.sinShards = 24
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
      maxStates: 30_000,
      timeLimitMs: 2_500,
    })
    const finalState = expectLegalReplay(initial, result.plan.steps)
    expect(calculateCorpseMetrics(finalState.corpse).displayedRed).toBe(
      result.plan.final.displayedRed,
    )
    expect(calculateCorpseMetrics(finalState.corpse).totalWhite).toBe(result.plan.final.totalWhite)
  })

  it('certifies a high-quality fallback when the search budget is tiny', () => {
    const initial = quick(2, 5)
    initial.resources.sinShards = 100
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
      unlockedDecorationMax: 26,
      maxStates: 500,
      timeLimitMs: 100,
      maxActions: 60,
    })
    expect(result.limitsHit).toBe(true)
    expect(result.plan.final.totalWhite).toBe(22)
    expect(result.plan.final.maxGraveRating).toBe(22)
    expect(result.plan.resourceUsage.sinShards).toBe(36)
    expect(result.proven).toBe(true)
    expect(result.certified).toBe(true)
    expect(result.plan.status).toBe('proven-optimal')
    const finalState = expectLegalReplay(initial, result.plan.steps)
    expect(calculateCorpseMetrics(finalState.corpse).totalWhite).toBe(22)
  })

  it('reaches 26 white from the enhanced advanced assembly', () => {
    const initial = createAdvancedPreparation({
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
      resources: {
        injections: {
          lye: 5,
          glue: 5,
          silver: 5,
          gold: 5,
          dark: 3,
          acid: 2,
          restore: 3,
          preservative: 3,
        },
        sinShards: 100,
      },
    })
    const result = optimizePreparation(initial, {
      ...constraints,
      objective: 'burial-max',
      unlockedDecorationMax: 26,
      maxStates: 500,
      timeLimitMs: 100,
      maxActions: 60,
    })
    expect(result.plan.final.totalWhite).toBe(26)
    expect(result.plan.final.displayedRed).toBe(0)
    expect(result.plan.final.maxGraveRating).toBe(26)
    expect(result.certified).toBe(true)
    const finalState = expectLegalReplay(initial, result.plan.steps)
    expect(calculateCorpseMetrics(finalState.corpse).totalWhite).toBe(26)
  })

  it('offers alternatives only when their action sequence differs', () => {
    const result = optimizePreparation(quick(4, 5), {
      ...constraints,
      objective: 'burial-max',
    })
    const signatures = new Set<string>([planSignature(result.plan)])
    for (const alternative of result.alternatives) {
      const signature = planSignature(alternative)
      expect(signatures.has(signature)).toBe(false)
      signatures.add(signature)
      expectLegalReplay(quick(4, 5), alternative.steps)
    }
  })
})
