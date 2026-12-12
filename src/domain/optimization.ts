import {
  ALL_FAMILIES,
  ENHANCEABLE_FAMILIES,
  INJECTIONS,
  PART_BY_FAMILY,
  STANDARD_FAMILIES,
} from '../data/parts'
import {
  applyAction,
  calculateActionCost,
  describeAction,
  describeActionDelta,
  validateAction,
  type CostWeights,
  type PreparationAction,
} from './actions'
import { calculateCorpseMetrics, clonePreparation } from './corpse'
import { enhancementTotalCost } from './enhancement'
import { calculateGraveRating } from './graveyard'
import type {
  DecorationConfiguration,
  InjectionId,
  OrganFamily,
  PreparationState,
  SkullBalance,
  UseIntent,
} from './types'
import { clamp, roundTo } from './utils'

export type OptimizationObjective =
  | 'burial-current'
  | 'burial-max'
  | 'potential'
  | 'zombie'
  | 'target-grave'
  | 'target-white'
  | 'efficiency'

export interface OptimizationConstraints {
  objective: OptimizationObjective
  target: number
  decorationConfig: DecorationConfiguration
  unlockedDecorationMax: number
  useIntent: UseIntent
  maxActions: number
  maxStates: number
  timeLimitMs: number
  allowExtractions: boolean
  allowInsertions: boolean
  allowEnhancements: boolean
  allowGold: boolean
  requireResurrectionEligibility: boolean
  preferFewestActions: boolean
  betterSaveSoul: boolean
  costWeights: CostWeights
}

export const DEFAULT_OPTIMIZATION_CONSTRAINTS: OptimizationConstraints = {
  objective: 'burial-max',
  target: 12,
  decorationConfig: {
    headstoneId: 'gravestone',
    fenceId: 'stone-grave-fence',
    headstoneCondition: 100,
    fenceCondition: 100,
    priestessRing: false,
  },
  unlockedDecorationMax: 12,
  useIntent: 'burial',
  maxActions: 60,
  maxStates: 160_000,
  timeLimitMs: 4_000,
  allowExtractions: true,
  allowInsertions: true,
  allowEnhancements: true,
  allowGold: true,
  requireResurrectionEligibility: false,
  preferFewestActions: false,
  betterSaveSoul: true,
  costWeights: {
    injections: {
      lye: 2,
      glue: 2,
      silver: 3,
      gold: 5,
      dark: 2,
      acid: 2,
      restore: 3,
      preservative: 3,
    },
    extraction: 1,
    insertion: 1,
    enhancementPerShard: 1,
    mistake: 1,
  },
}

export interface Evaluation {
  signedRed: number
  signedWhite: number
  displayedRed: number
  totalWhite: number
  usableWhite: number
  greenSkulls: number
  freshness: number
  effectiveFreshness: number
  resurrectionEligible: boolean
  graveRating: number
  maxGraveRating: number
  currentDecoration: number
  maxDecoration: number
  decorationNeeded: number
  unusedDecoration: number
  zombiePercent: number
  potential: number
  metric: number
}

export interface OptimizationStep {
  action: PreparationAction
  label: string
  delta: string
  cost: number
  cumulativeCost: number
  before: Evaluation
  after: Evaluation
}

export interface ResourceUsage {
  injections: Partial<Record<InjectionId, number>>
  sinShards: number
  operations: number
  relativeCost: number
}

export interface OptimizationPlan {
  steps: OptimizationStep[]
  finalState: PreparationState
  initial: Evaluation
  final: Evaluation
  resourceUsage: ResourceUsage
  label: string
  status: OptimizationStatus
}

export type OptimizationStatus =
  'proven-optimal' | 'best-found' | 'target-unreachable' | 'no-improvement'

export interface OptimizationResult {
  plan: OptimizationPlan
  alternatives: OptimizationPlan[]
  objective: OptimizationObjective
  target: number
  statesExplored: number
  limitsHit: boolean
  proven: boolean
  certified: boolean
  notes: string[]
  assumptions: string[]
  searchMs: number
}

interface SearchRecord {
  state: PreparationState
  cost: number
  steps: number
  parentKey: string | null
  action: PreparationAction | null
  actionCost: number
  key: string
}

class MinHeap {
  private items: SearchRecord[] = []

  get size(): number {
    return this.items.length
  }

  push(record: SearchRecord): void {
    this.items.push(record)
    this.bubbleUp(this.items.length - 1)
  }

  pop(): SearchRecord | undefined {
    if (this.items.length === 0) return undefined
    const top = this.items[0]
    const last = this.items.pop()
    if (this.items.length > 0 && last) {
      this.items[0] = last
      this.bubbleDown(0)
    }
    return top
  }

  private less(a: SearchRecord, b: SearchRecord): boolean {
    if (a.cost !== b.cost) return a.cost < b.cost
    if (a.steps !== b.steps) return a.steps < b.steps
    return a.key < b.key
  }

  private bubbleUp(index: number): void {
    const item = this.items[index]
    if (!item) return
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2)
      const parent = this.items[parentIndex]
      if (!parent || !this.less(item, parent)) break
      this.items[parentIndex] = item
      this.items[index] = parent
      index = parentIndex
    }
  }

  private bubbleDown(index: number): void {
    while (true) {
      const left = index * 2 + 1
      const right = left + 1
      let smallest = index
      const smallestItem = this.items[smallest]
      const leftItem = this.items[left]
      if (leftItem && smallestItem && this.less(leftItem, smallestItem)) smallest = left
      const smallestNow = this.items[smallest]
      const rightItem = this.items[right]
      if (rightItem && smallestNow && this.less(rightItem, smallestNow)) smallest = right
      if (smallest === index) break
      const current = this.items[index]
      const swap = this.items[smallest]
      if (!current || !swap) break
      this.items[index] = swap
      this.items[smallest] = current
      index = smallest
    }
  }
}

export function evaluatePreparation(
  state: PreparationState,
  constraints: Pick<
    OptimizationConstraints,
    'decorationConfig' | 'unlockedDecorationMax' | 'objective'
  >,
): Evaluation {
  const corpse = calculateCorpseMetrics(state.corpse)
  const grave = calculateGraveRating(
    state,
    constraints.decorationConfig,
    constraints.unlockedDecorationMax,
  )
  const effectiveWhite = Math.max(1, corpse.totalWhite)
  const zombiePercent = (effectiveWhite / 40) * 100
  const potential = corpse.totalWhite * 100 - corpse.displayedRed
  const metric = metricForObjective(constraints.objective, {
    graveRating: grave.graveRating,
    maxGraveRating: grave.maxRatingWithUnlockedDecorations,
    totalWhite: corpse.totalWhite,
    displayedRed: corpse.displayedRed,
    potential,
    zombiePercent,
  })
  return {
    signedRed: corpse.signedRed,
    signedWhite: corpse.signedWhite,
    displayedRed: corpse.displayedRed,
    totalWhite: corpse.totalWhite,
    usableWhite: corpse.freshness.usableWhite,
    greenSkulls: corpse.freshness.greenSkulls,
    freshness: corpse.freshness.freshness,
    effectiveFreshness: corpse.freshness.effectiveFreshness,
    resurrectionEligible: corpse.freshness.resurrectionEligible,
    graveRating: grave.graveRating,
    maxGraveRating: grave.maxRatingWithUnlockedDecorations,
    currentDecoration: grave.effectiveDecoration,
    maxDecoration: grave.maxUnlockedDecoration,
    decorationNeeded: grave.decorationNeededForFullPotential,
    unusedDecoration: grave.unusedDecoration,
    zombiePercent,
    potential,
    metric,
  }
}

function metricForObjective(
  objective: OptimizationObjective,
  values: {
    graveRating: number
    maxGraveRating: number
    totalWhite: number
    displayedRed: number
    potential: number
    zombiePercent: number
  },
): number {
  switch (objective) {
    case 'burial-current':
    case 'target-grave':
    case 'efficiency':
      return values.graveRating
    case 'burial-max':
      return values.maxGraveRating
    case 'potential':
      return values.potential
    case 'zombie':
    case 'target-white':
      return values.totalWhite
  }
}

export function searchStateKey(state: PreparationState): string {
  const parts = ALL_FAMILIES.map((family) => {
    const part = state.corpse.parts[family]
    return part ? `${family}:${part.red}:${part.white}:${part.dark ? 1 : 0}` : ''
  })
    .filter(Boolean)
    .join('|')
  const tray = [...state.tray]
    .map((organ) => `${organ.family}:${organ.red}:${organ.white}:${organ.dark ? 1 : 0}`)
    .sort()
    .join('|')
  const injections = [...state.corpse.injections].sort().join(',')
  const stock = INJECTIONS.map((injection) => state.resources.injections[injection.id]).join(',')
  return [
    parts,
    tray,
    injections,
    stock,
    state.resources.sinShards,
    roundTo(state.corpse.freshness, 3),
    state.corpse.preserved ? 1 : 0,
    roundTo(state.corpse.decayMultiplier, 3),
    state.corpse.surgicalMistakes,
    `${state.corpse.unresolved.red},${state.corpse.unresolved.white}`,
    state.corpse.greenSkullsOverride ?? 'auto',
  ].join('::')
}

export function generateOptimizationActions(
  state: PreparationState,
  constraints: OptimizationConstraints,
): PreparationAction[] {
  const actions: PreparationAction[] = []

  for (const injection of INJECTIONS) {
    if (injection.id === 'preservative') continue
    if (injection.id === 'gold' && !constraints.allowGold) continue
    if (state.corpse.injections.includes(injection.id)) continue
    if (state.resources.injections[injection.id] <= 0) continue
    if (injection.id === 'restore') {
      if (state.corpse.freshness >= 100) continue
      const before = calculateCorpseMetrics(state.corpse).freshness.usableWhite
      const after = calculateCorpseMetrics({
        ...state.corpse,
        freshness: clamp(state.corpse.freshness + 50, 0, 100),
      }).freshness.usableWhite
      if (after <= before) continue
    }
    const validation = validateAction(state, {
      type: 'applyInjection',
      injectionId: injection.id,
    })
    if (validation.valid) {
      actions.push({ type: 'applyInjection', injectionId: injection.id })
    }
  }

  if (constraints.allowExtractions) {
    for (const family of ALL_FAMILIES) {
      if (!state.corpse.parts[family]) continue
      const validation = validateAction(state, { type: 'extract', family })
      if (validation.valid) actions.push({ type: 'extract', family })
    }
  }

  if (constraints.allowInsertions) {
    for (const organ of state.tray) {
      if (state.corpse.parts[organ.family]) continue
      const validation = validateAction(state, { type: 'insert', organId: organ.id })
      if (validation.valid) actions.push({ type: 'insert', organId: organ.id })
    }
  }

  if (constraints.allowEnhancements && constraints.betterSaveSoul) {
    for (const organ of state.tray) {
      if (organ.dark) continue
      if (!ENHANCEABLE_FAMILIES.includes(organ.family)) continue
      if (organ.white >= 3) continue
      const target = organ.white + 1
      const validation = validateAction(
        state,
        { type: 'enhance', organId: organ.id, colour: 'white', target },
        { betterSaveSoul: true },
      )
      if (validation.valid) {
        actions.push({ type: 'enhance', organId: organ.id, colour: 'white', target })
      }
    }
  }

  return actions
}

function planCandidateIsBetter(
  candidate: { cost: number; steps: number; key: string; evaluation: Evaluation },
  current: { cost: number; steps: number; key: string; evaluation: Evaluation } | null,
  constraints: OptimizationConstraints,
): boolean {
  if (!current) return true
  const isTarget =
    constraints.objective === 'target-grave' || constraints.objective === 'target-white'
  if (isTarget) {
    const candidateReached = candidate.evaluation.metric >= constraints.target
    const currentReached = current.evaluation.metric >= constraints.target
    if (candidateReached !== currentReached) return candidateReached
    if (candidateReached && currentReached) {
      if (candidate.cost !== current.cost) return candidate.cost < current.cost
      if (candidate.evaluation.metric !== current.evaluation.metric) {
        return candidate.evaluation.metric > current.evaluation.metric
      }
      if (candidate.steps !== current.steps) return candidate.steps < current.steps
      return candidate.key < current.key
    }
    if (candidate.evaluation.metric !== current.evaluation.metric) {
      return candidate.evaluation.metric > current.evaluation.metric
    }
    if (candidate.cost !== current.cost) return candidate.cost < current.cost
    return candidate.steps < current.steps
  }

  if (candidate.evaluation.metric !== current.evaluation.metric) {
    return candidate.evaluation.metric > current.evaluation.metric
  }
  if (constraints.preferFewestActions && candidate.steps !== current.steps) {
    return candidate.steps < current.steps
  }
  if (candidate.cost !== current.cost) return candidate.cost < current.cost
  if (candidate.steps !== current.steps) return candidate.steps < current.steps
  return candidate.key < current.key
}

function compareEfficiencyCandidates(
  candidate: { cost: number; steps: number; key: string; evaluation: Evaluation },
  current: { cost: number; steps: number; key: string; evaluation: Evaluation } | null,
  initialMetric: number,
): boolean {
  if (!current) return true
  const candidateGain = Math.max(0, candidate.evaluation.metric - initialMetric)
  const currentGain = Math.max(0, current.evaluation.metric - initialMetric)
  const candidateScore = candidate.cost > 0 ? candidateGain / candidate.cost : 0
  const currentScore = current.cost > 0 ? currentGain / current.cost : 0
  if (Math.abs(candidateScore - currentScore) > 1e-9) return candidateScore > currentScore
  if (candidateGain !== currentGain) return candidateGain > currentGain
  if (candidate.cost !== current.cost) return candidate.cost < current.cost
  if (candidate.steps !== current.steps) return candidate.steps < current.steps
  return candidate.key < current.key
}

function reconstructPlan(
  bestRecord: SearchRecord,
  records: Map<string, SearchRecord>,
  constraints: OptimizationConstraints,
): OptimizationPlan {
  const chain: SearchRecord[] = []
  let cursor: SearchRecord | undefined = bestRecord
  while (cursor) {
    chain.push(cursor)
    cursor = cursor.parentKey ? records.get(cursor.parentKey) : undefined
  }
  chain.reverse()
  const initialEvaluation = evaluatePreparation(chain[0]?.state ?? bestRecord.state, constraints)
  const steps: OptimizationStep[] = []
  let cumulativeCost = 0
  for (let index = 1; index < chain.length; index += 1) {
    const record = chain[index]
    const previous = chain[index - 1]
    if (!record || !previous || !record.action) continue
    cumulativeCost += record.actionCost
    steps.push({
      action: record.action,
      label: describeAction(record.action),
      delta: describeActionDelta(record.action, previous.state),
      cost: record.actionCost,
      cumulativeCost,
      before: evaluatePreparation(previous.state, constraints),
      after: evaluatePreparation(record.state, constraints),
    })
  }
  const finalEvaluation = evaluatePreparation(bestRecord.state, constraints)
  const initialResources = chain[0]?.state.resources ?? bestRecord.state.resources
  const injectionsUsed: Partial<Record<InjectionId, number>> = {}
  for (const injection of INJECTIONS) {
    const used =
      initialResources.injections[injection.id] -
      bestRecord.state.resources.injections[injection.id]
    if (used > 0) injectionsUsed[injection.id] = used
  }
  return {
    steps,
    finalState: clonePreparation(bestRecord.state),
    initial: initialEvaluation,
    final: finalEvaluation,
    resourceUsage: {
      injections: injectionsUsed,
      sinShards: Math.max(0, initialResources.sinShards - bestRecord.state.resources.sinShards),
      operations: steps.length,
      relativeCost: cumulativeCost,
    },
    label: 'Recommended plan',
    status: 'proven-optimal',
  }
}

function statusFromState(
  finalMetric: number,
  initialMetric: number,
  constraints: OptimizationConstraints,
  limitsHit: boolean,
): OptimizationStatus {
  const targetObjective =
    constraints.objective === 'target-grave' || constraints.objective === 'target-white'
  if (targetObjective) {
    if (finalMetric < constraints.target) {
      return limitsHit ? 'best-found' : 'target-unreachable'
    }
    return limitsHit ? 'best-found' : 'proven-optimal'
  }
  if (finalMetric === initialMetric) return 'no-improvement'
  return limitsHit ? 'best-found' : 'proven-optimal'
}

interface AssemblyVariant {
  enhance: boolean
  extract: OrganFamily[]
  reinsert: OrganFamily[]
}

function buildHeuristicActions(
  initial: PreparationState,
  variant: AssemblyVariant,
  constraints: OptimizationConstraints,
): PreparationAction[] {
  let state = clonePreparation(initial)
  const actions: PreparationAction[] = []
  const run = (action: PreparationAction): boolean => {
    const validation = validateAction(state, action, {
      betterSaveSoul: constraints.betterSaveSoul,
    })
    if (!validation.valid) return false
    state = applyAction(state, action, { betterSaveSoul: constraints.betterSaveSoul })
    actions.push(action)
    return true
  }

  for (const family of variant.extract) {
    if (state.corpse.parts[family]) {
      run({ type: 'extract', family })
    }
  }

  if (variant.enhance && constraints.betterSaveSoul) {
    for (const family of variant.extract) {
      if (!variant.reinsert.includes(family) && !['flesh', 'skin'].includes(family)) continue
      while (true) {
        const organ = state.tray.find((candidate) => candidate.family === family)
        if (!organ || organ.dark || organ.white >= 3) break
        const target = organ.white + 1
        const validation = validateAction(
          state,
          { type: 'enhance', organId: organ.id, colour: 'white', target },
          { betterSaveSoul: true },
        )
        if (!validation.valid) break
        run({ type: 'enhance', organId: organ.id, colour: 'white', target })
      }
    }
  }

  for (const family of variant.reinsert) {
    const organ = state.tray.find((candidate) => candidate.family === family)
    if (organ) run({ type: 'insert', organId: organ.id })
  }

  return actions
}

function buildPlanFromActions(
  initial: PreparationState,
  assemblyActions: PreparationAction[],
  injectionPlan: OptimizationPlan | null,
  constraints: OptimizationConstraints,
  label: string,
  status: OptimizationStatus,
): OptimizationPlan | null {
  let state = clonePreparation(initial)
  const actions = [...assemblyActions, ...(injectionPlan?.steps.map((step) => step.action) ?? [])]
  const steps: OptimizationStep[] = []
  let cumulativeCost = 0
  const initialEvaluation = evaluatePreparation(initial, constraints)
  for (const action of actions) {
    const validation = validateAction(state, action, {
      betterSaveSoul: constraints.betterSaveSoul,
    })
    if (!validation.valid) return null
    const before = evaluatePreparation(state, constraints)
    const next = applyAction(state, action, { betterSaveSoul: constraints.betterSaveSoul })
    const after = evaluatePreparation(next, constraints)
    const cost = calculateActionCost(action, constraints.costWeights, state)
    cumulativeCost += cost
    steps.push({
      action,
      label: describeAction(action),
      delta: describeActionDelta(action, state),
      cost,
      cumulativeCost,
      before,
      after,
    })
    state = next
  }
  const final = evaluatePreparation(state, constraints)
  const injectionsUsed: Partial<Record<InjectionId, number>> = {}
  for (const injection of INJECTIONS) {
    const used =
      initial.resources.injections[injection.id] - state.resources.injections[injection.id]
    if (used > 0) injectionsUsed[injection.id] = used
  }
  return {
    steps,
    finalState: clonePreparation(state),
    initial: initialEvaluation,
    final,
    resourceUsage: {
      injections: injectionsUsed,
      sinShards: Math.max(0, initial.resources.sinShards - state.resources.sinShards),
      operations: steps.length,
      relativeCost: cumulativeCost,
    },
    label,
    status,
  }
}

function heuristicPlanIsBetter(
  candidate: OptimizationPlan,
  current: OptimizationPlan,
  constraints: OptimizationConstraints,
): boolean {
  const isTarget =
    constraints.objective === 'target-grave' || constraints.objective === 'target-white'
  if (isTarget) {
    const candidateReached = candidate.final.metric >= constraints.target
    const currentReached = current.final.metric >= constraints.target
    if (currentReached !== candidateReached) return candidateReached
    if (candidateReached && currentReached) return false
  }
  if (constraints.objective === 'efficiency') {
    const initialMetric = current.initial.metric
    const candidateGain = Math.max(0, candidate.final.metric - initialMetric)
    const currentGain = Math.max(0, current.final.metric - initialMetric)
    const candidateScore =
      candidate.resourceUsage.relativeCost > 0
        ? candidateGain / candidate.resourceUsage.relativeCost
        : 0
    const currentScore =
      current.resourceUsage.relativeCost > 0 ? currentGain / current.resourceUsage.relativeCost : 0
    if (Math.abs(candidateScore - currentScore) > 1e-9) return candidateScore > currentScore
  }
  if (candidate.final.metric !== current.final.metric) {
    return candidate.final.metric > current.final.metric
  }
  if (candidate.resourceUsage.relativeCost !== current.resourceUsage.relativeCost) {
    return candidate.resourceUsage.relativeCost < current.resourceUsage.relativeCost
  }
  return candidate.steps.length < current.steps.length
}

function buildHeuristicFallback(
  initial: PreparationState,
  constraints: OptimizationConstraints,
  currentPlan: OptimizationPlan,
): OptimizationPlan | null {
  const variants: AssemblyVariant[] = [
    {
      enhance: true,
      extract: ['flesh', 'skin', 'blood', 'fat'],
      reinsert: ['flesh', 'skin', 'blood', 'fat'],
    },
    {
      enhance: true,
      extract: ['flesh', 'skin', 'blood', 'fat'],
      reinsert: ['flesh', 'skin'],
    },
    {
      enhance: false,
      extract: ['blood', 'fat'],
      reinsert: [],
    },
  ]
  let best: OptimizationPlan | null = null
  for (const variant of variants) {
    const assemblyActions = buildHeuristicActions(initial, variant, constraints)
    if (assemblyActions.length === 0) continue
    const assembled = assemblyActions.reduce(
      (state, action) => applyAction(state, action, { betterSaveSoul: constraints.betterSaveSoul }),
      clonePreparation(initial),
    )
    const injectionSearch = optimizePreparation(
      assembled,
      {
        ...constraints,
        allowExtractions: false,
        allowInsertions: false,
        allowEnhancements: false,
        maxActions: 8,
        maxStates: 40_000,
        timeLimitMs: 300,
      },
      { includeAlternatives: false, useFallback: false },
    )
    const candidate = buildPlanFromActions(
      initial,
      assemblyActions,
      injectionSearch.plan,
      constraints,
      'High-quality fallback',
      'best-found',
    )
    if (!candidate || candidate.steps.length === 0) continue
    if (candidate.steps.length > constraints.maxActions) continue
    if (!best || heuristicPlanIsBetter(candidate, best, constraints)) best = candidate
  }
  if (best && heuristicPlanIsBetter(best, currentPlan, constraints)) return best
  return null
}

function whiteUpperBound(initial: PreparationState, constraints: OptimizationConstraints): number {
  const current = calculateCorpseMetrics(initial.corpse)
  const families: OrganFamily[] = [
    'skull',
    'bone',
    'flesh',
    'skin',
    'blood',
    'fat',
    'heart',
    'brain',
    'intestines',
  ]
  let bestPartsWhite = 0
  for (const family of families) {
    let familyBest = 0
    const present = initial.corpse.parts[family]
    if (present) {
      const canEnhance =
        constraints.betterSaveSoul &&
        !present.dark &&
        ['blood', 'fat', 'flesh', 'skin', 'heart', 'brain', 'intestines'].includes(family)
      familyBest = Math.max(familyBest, canEnhance && present.white < 3 ? 3 : present.white)
    }
    for (const organ of initial.tray) {
      if (organ.family !== family) continue
      const canEnhance =
        constraints.betterSaveSoul &&
        !organ.dark &&
        ['blood', 'fat', 'flesh', 'skin', 'heart', 'brain', 'intestines'].includes(family)
      familyBest = Math.max(familyBest, canEnhance && organ.white < 3 ? 3 : organ.white)
    }
    bestPartsWhite += familyBest
  }
  const currentPartsWhite = families.reduce(
    (total, family) => total + (initial.corpse.parts[family]?.white ?? 0),
    0,
  )
  const futureInjectionWhite = INJECTIONS.filter(
    (injection) =>
      ['lye', 'glue', 'silver', 'gold'].includes(injection.id) &&
      !initial.corpse.injections.includes(injection.id) &&
      initial.resources.injections[injection.id] > 0,
  ).reduce((total, injection) => total + Math.max(0, injection.white), 0)
  return Math.max(0, current.totalWhite - currentPartsWhite + bestPartsWhite + futureInjectionWhite)
}

function certifiedOptimal(
  plan: OptimizationPlan,
  initial: PreparationState,
  constraints: OptimizationConstraints,
): boolean {
  if (constraints.objective === 'target-grave' || constraints.objective === 'target-white') {
    return false
  }
  if (constraints.objective === 'efficiency') return false
  const whiteBound = whiteUpperBound(initial, constraints)
  if (constraints.objective === 'zombie') {
    return plan.final.totalWhite >= whiteBound
  }
  if (constraints.objective === 'potential') {
    return plan.final.totalWhite >= whiteBound && plan.final.displayedRed === 0
  }
  const decorationBound =
    constraints.objective === 'burial-current'
      ? plan.final.currentDecoration
      : constraints.unlockedDecorationMax
  const ratingBound = Math.min(whiteBound, Math.max(0, decorationBound))
  return plan.final.metric >= ratingBound
}

export function optimizePreparation(
  initial: PreparationState,
  constraints: OptimizationConstraints,
  options: {
    includeAlternatives?: boolean
    onProgress?: (statesExplored: number) => void
    useFallback?: boolean
  } = {},
): OptimizationResult {
  const startTime = Date.now()
  const queue = new MinHeap()
  const initialKey = searchStateKey(initial)
  const initialRecord: SearchRecord = {
    state: clonePreparation(initial),
    cost: 0,
    steps: 0,
    parentKey: null,
    action: null,
    actionCost: 0,
    key: initialKey,
  }
  queue.push(initialRecord)
  const records = new Map<string, SearchRecord>()
  records.set(initialKey, initialRecord)
  const bestCost = new Map<string, number>()
  bestCost.set(initialKey, 0)
  const initialEvaluation = evaluatePreparation(initial, constraints)
  let bestRecord: SearchRecord = initialRecord
  let bestCandidate: { cost: number; steps: number; key: string; evaluation: Evaluation } | null =
    constraints.objective === 'efficiency'
      ? null
      : {
          cost: 0,
          steps: 0,
          key: initialKey,
          evaluation: initialEvaluation,
        }
  let limitsHit = false
  let statesExplored = 0

  while (queue.size > 0) {
    const record = queue.pop()
    if (!record) break
    const known = bestCost.get(record.key)
    if (known !== undefined && record.cost > known) continue

    statesExplored += 1
    if (statesExplored % 1024 === 0) options.onProgress?.(statesExplored)
    if (statesExplored > constraints.maxStates) {
      limitsHit = true
      break
    }
    if (statesExplored % 256 === 0) {
      if (Date.now() - startTime > constraints.timeLimitMs) {
        limitsHit = true
        break
      }
    }

    const evaluation = evaluatePreparation(record.state, constraints)
    const eligible = !constraints.requireResurrectionEligibility || evaluation.resurrectionEligible
    const candidate = {
      cost: record.cost,
      steps: record.steps,
      key: record.key,
      evaluation,
    }
    let improved = false
    if (eligible) {
      if (constraints.objective === 'efficiency') {
        const current = bestCandidate
        if (
          current === null ||
          compareEfficiencyCandidates(candidate, current, initialEvaluation.metric)
        ) {
          improved = true
        }
      } else if (planCandidateIsBetter(candidate, bestCandidate, constraints)) {
        improved = true
      }
    }
    if (improved) {
      bestCandidate = candidate
      bestRecord = record
    }

    if (record.steps >= constraints.maxActions) continue

    const actions = generateOptimizationActions(record.state, constraints)
    for (const action of actions) {
      const validation = validateAction(record.state, action, {
        betterSaveSoul: constraints.betterSaveSoul,
      })
      if (!validation.valid) continue
      const nextState = applyAction(record.state, action, {
        betterSaveSoul: constraints.betterSaveSoul,
      })
      const key = searchStateKey(nextState)
      const actionCost = calculateActionCost(action, constraints.costWeights, record.state)
      const nextCost = record.cost + actionCost
      const knownCost = bestCost.get(key)
      if (knownCost !== undefined && nextCost >= knownCost) continue
      const nextRecord: SearchRecord = {
        state: nextState,
        cost: nextCost,
        steps: record.steps + 1,
        parentKey: record.key,
        action,
        actionCost,
        key,
      }
      bestCost.set(key, nextCost)
      records.set(key, nextRecord)
      queue.push(nextRecord)
    }
  }

  let plan = reconstructPlan(bestRecord, records, constraints)
  let fallbackUsed = false
  if (limitsHit && options.useFallback !== false) {
    const fallback = buildHeuristicFallback(initial, constraints, plan)
    if (fallback) {
      plan = fallback
      fallbackUsed = true
    }
  }
  const certified = certifiedOptimal(plan, initial, constraints)
  const finalMetric = plan.final.metric
  const status = statusFromState(finalMetric, initialEvaluation.metric, constraints, limitsHit)
  plan.status = certified ? 'proven-optimal' : status
  const isTarget =
    constraints.objective === 'target-grave' || constraints.objective === 'target-white'
  if (isTarget) {
    plan.label = finalMetric >= constraints.target ? 'Target reached' : 'Closest plan found'
  } else if (status === 'no-improvement') {
    plan.label = 'No improvement needed'
  } else if (fallbackUsed) {
    plan.label = certified ? 'Certified optimal plan' : 'High-quality fallback'
  }

  const notes: string[] = []
  if (limitsHit) {
    if (certified) {
      notes.push(
        `Search stopped at the configured budget (${statesExplored.toLocaleString()} states), but the returned plan reaches a theoretical upper bound for the modelled actions and stock. It is therefore optimal under those assumptions.`,
      )
    } else {
      notes.push(
        `Search stopped at the configured budget (${statesExplored.toLocaleString()} states, ${constraints.maxActions} actions maximum). This is the best plan found, not a proof of global optimality.`,
      )
    }
    if (fallbackUsed) {
      notes.push(
        certified
          ? 'A deterministic high-quality assembly was also evaluated after the search budget was reached. It scored better and meets the certified upper bound.'
          : 'Because the search budget was reached, a deterministic high-quality assembly was also evaluated. It scored better than the best plan reached by the exhaustive search and is returned as a fallback; it is still not proven optimal.',
      )
    }
  } else {
    notes.push(
      'The search space was exhausted under the modelled actions, so this plan is optimal for the selected objective and cost weights.',
    )
  }
  if (constraints.objective === 'target-grave' && finalMetric < constraints.target) {
    notes.push(
      'The requested grave rating was not reachable within the modelled actions and stock. Try enabling more DLC decorations, more organ control or more search depth.',
    )
  }
  if (constraints.objective === 'target-white' && finalMetric < constraints.target) {
    notes.push(
      'The requested white-skull total was not reachable. Quick mode aggregates the three important organs; use Organ Workshop for exact 21-white assemblies.',
    )
  }
  if (constraints.requireResurrectionEligibility) {
    notes.push(
      'Every candidate plan must keep freshness at or above 90% for resurrection. Restore is searched when it can help.',
    )
  } else {
    notes.push(
      'Resurrection eligibility is reported separately; freshness decay does not reduce zombie work efficiency.',
    )
  }
  if (plan.steps.some((step) => step.action.type === 'enhance')) {
    notes.push(
      'Sin Shard enhancement is modelled as +1 white per step with the verified step cost.',
    )
  }
  if (
    constraints.objective === 'efficiency' &&
    bestCandidate &&
    plan.final.metric <= initialEvaluation.metric
  ) {
    notes.push(
      'No action combination improved the grave rating enough to justify its relative cost.',
    )
  }

  const assumptions = [
    'Surgery and injection procedures succeed; random Surgeon’s Mistake events are not predicted.',
    'Each injection type can be used once, and injection legality is checked against the state immediately before each step.',
    'Relative cost weights are planning weights, not verified coin prices or ingredient quantities.',
    'Preservative is excluded from automatic search because it does not change current skulls, freshness or grave rating.',
  ]

  if (constraints.requireResurrectionEligibility && !plan.final.resurrectionEligible) {
    notes.push(
      'No searched plan kept freshness at or above 90%. The returned plan is the closest best-found option and is not resurrection-eligible.',
    )
  }

  let alternatives: OptimizationPlan[] = []
  if (options.includeAlternatives !== false && !fallbackUsed) {
    alternatives = generateAlternatives(initial, constraints, plan, startTime)
  }

  return {
    plan,
    alternatives,
    objective: constraints.objective,
    target: constraints.target,
    statesExplored,
    limitsHit,
    proven: !limitsHit || certified,
    certified,
    notes,
    assumptions,
    searchMs: Date.now() - startTime,
  }
}

function generateAlternatives(
  initial: PreparationState,
  constraints: OptimizationConstraints,
  mainPlan: OptimizationPlan,
  startTime: number,
): OptimizationPlan[] {
  const alternatives: OptimizationPlan[] = []
  const seen = new Set([planSignature(mainPlan)])
  const remainingTime = Math.max(0, 6_000 - (Date.now() - startTime))

  const tryVariant = (label: string, variant: Partial<OptimizationConstraints>): void => {
    if (Date.now() - startTime > 6_000) return
    const variantConstraints: OptimizationConstraints = {
      ...constraints,
      ...variant,
      timeLimitMs: Math.min(constraints.timeLimitMs, Math.max(250, remainingTime)),
      maxStates: Math.min(constraints.maxStates, 60_000),
    }
    const result = optimizePreparation(initial, variantConstraints, { includeAlternatives: false })
    if (result.plan.steps.length === 0) return
    const signature = planSignature(result.plan)
    if (seen.has(signature)) return
    seen.add(signature)
    alternatives.push({ ...result.plan, label })
  }

  if (
    constraints.allowGold &&
    mainPlan.steps.some(
      (step) => step.action.type === 'applyInjection' && step.action.injectionId === 'gold',
    )
  ) {
    tryVariant('No Gold injection', { allowGold: false })
  }

  const fewest = optimizePreparation(
    initial,
    {
      ...constraints,
      preferFewestActions: true,
      timeLimitMs: Math.min(constraints.timeLimitMs, Math.max(250, remainingTime)),
      maxStates: Math.min(constraints.maxStates, 60_000),
    },
    { includeAlternatives: false },
  )
  if (
    fewest.plan.steps.length > 0 &&
    !seen.has(planSignature(fewest.plan)) &&
    fewest.plan.final.metric >= mainPlan.final.metric
  ) {
    alternatives.push({ ...fewest.plan, label: 'Fewest actions, equal quality' })
    seen.add(planSignature(fewest.plan))
  }

  if (constraints.objective === 'target-grave' || constraints.objective === 'target-white') {
    const bestObjective: OptimizationObjective =
      constraints.objective === 'target-grave' ? 'burial-current' : 'potential'
    tryVariant('Higher quality, higher cost', { objective: bestObjective, target: 0 })
  }

  return alternatives.slice(0, 3)
}

export function planSignature(plan: OptimizationPlan): string {
  return plan.steps
    .map((step) => {
      const action = step.action
      switch (action.type) {
        case 'extract':
          return `x:${action.family}`
        case 'insert':
          return `i:${action.organId}`
        case 'applyInjection':
          return `j:${action.injectionId}`
        case 'enhance':
          return `e:${action.organId}:${action.colour}:${action.target}`
        case 'recordMistake':
          return 'm'
      }
    })
    .join('|')
}

export interface ApplyPlanResult {
  state: PreparationState
  applied: number
  error: string | null
  snapshots: PreparationState[]
}

export function applyOptimizationPlan(
  initial: PreparationState,
  plan: OptimizationPlan,
  options: { betterSaveSoul: boolean },
): ApplyPlanResult {
  let current = clonePreparation(initial)
  const snapshots: PreparationState[] = [clonePreparation(current)]
  for (let index = 0; index < plan.steps.length; index += 1) {
    const step = plan.steps[index]
    if (!step) break
    const validation = validateAction(current, step.action, options)
    if (!validation.valid) {
      return {
        state: current,
        applied: index,
        error: validation.reason ?? 'Plan step became invalid.',
        snapshots,
      }
    }
    current = applyAction(current, step.action, options)
    snapshots.push(clonePreparation(current))
  }
  return { state: current, applied: plan.steps.length, error: null, snapshots }
}

export function describeObjective(objective: OptimizationObjective): string {
  switch (objective) {
    case 'burial-current':
      return 'Maximum burial quality with current decorations'
    case 'burial-max':
      return 'Maximum burial quality with unlocked decorations'
    case 'potential':
      return 'Maximum long-term corpse potential'
    case 'zombie':
      return 'Maximum zombie efficiency'
    case 'target-grave':
      return 'Minimum cost to reach a grave rating'
    case 'target-white':
      return 'Minimum cost to reach a white-skull total'
    case 'efficiency':
      return 'Best burial improvement per relative cost'
  }
}

export function objectiveNeedsTarget(objective: OptimizationObjective): boolean {
  return objective === 'target-grave' || objective === 'target-white'
}

export function summarizeActionFamilies(state: PreparationState): string {
  const present = STANDARD_FAMILIES.filter((family) => state.corpse.parts[family]).map(
    (family) => PART_BY_FAMILY[family].name,
  )
  return present.length > 0 ? present.join(', ') : 'No standard parts left'
}

export function planUnresolvedPotential(state: PreparationState): SkullBalance {
  const metrics = calculateCorpseMetrics(state.corpse)
  return { red: metrics.signedRed, white: metrics.signedWhite }
}

export function enhancementCostPreview(state: PreparationState, organId: string): number {
  const organ = state.tray.find((candidate) => candidate.id === organId)
  if (!organ) return 0
  return enhancementTotalCost(organ.white, Math.min(3, organ.white + 1))
}
