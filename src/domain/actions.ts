import { INJECTION_BY_ID, INJECTIONS, PART_BY_FAMILY } from '../data/parts'
import { calculateCorpseMetrics, clonePreparation, cloneResources } from './corpse'
import {
  enhancementEligibility,
  enhancementTotalCost,
  MAX_ENHANCED_SKULL_VALUE,
} from './enhancement'
import type { InjectionId, OrganFamily, PreparationState } from './types'
import { clamp } from './utils'

export type PreparationAction =
  | { type: 'extract'; family: OrganFamily }
  | { type: 'insert'; organId: string }
  | { type: 'applyInjection'; injectionId: InjectionId }
  | { type: 'enhance'; organId: string; colour: 'red' | 'white'; target: number }
  | { type: 'recordMistake' }

export interface ActionValidation {
  valid: boolean
  reason: string | null
  warnings: string[]
}

export interface CostWeights {
  injections: Record<InjectionId, number>
  extraction: number
  insertion: number
  enhancementPerShard: number
  mistake: number
}

export const DEFAULT_COST_WEIGHTS: CostWeights = {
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
}

export interface ActionOptions {
  betterSaveSoul?: boolean
}

export function validateAction(
  state: PreparationState,
  action: PreparationAction,
  options: ActionOptions = {},
): ActionValidation {
  const warnings: string[] = []
  const fail = (reason: string): ActionValidation => ({ valid: false, reason, warnings })

  if (action.type === 'extract') {
    const part = state.corpse.parts[action.family]
    if (!part) {
      return fail(`${PART_BY_FAMILY[action.family].name} is not present in this corpse.`)
    }
    if (state.tray.some((organ) => organ.family === action.family)) {
      warnings.push('An organ from this family is already on the preparation tray.')
    }
    return { valid: true, reason: null, warnings }
  }

  if (action.type === 'insert') {
    const organ = state.tray.find((candidate) => candidate.id === action.organId)
    if (!organ) {
      return fail('That organ is no longer on the preparation tray.')
    }
    if (state.corpse.parts[organ.family]) {
      return fail(
        `The ${PART_BY_FAMILY[organ.family].name.toLowerCase()} slot is occupied. Remove the existing part first.`,
      )
    }
    return { valid: true, reason: null, warnings }
  }

  if (action.type === 'applyInjection') {
    const injection = INJECTION_BY_ID[action.injectionId]
    if (state.corpse.injections.includes(action.injectionId)) {
      return fail(`${injection.name} injection has already been applied to this corpse.`)
    }
    const stock = state.resources.injections[action.injectionId]
    if (stock <= 0) {
      return fail(
        `No ${injection.name} injection remains in the simulated stock. Adjust stock in Settings.`,
      )
    }
    const metrics = calculateCorpseMetrics(state.corpse)
    if (injection.red < 0 && -injection.red > metrics.displayedRed) {
      return fail(
        `${injection.name} would remove ${-injection.red} red skull${
          -injection.red === 1 ? '' : 's'
        }, but only ${metrics.displayedRed} is displayed. Apply Lye or Dark first, or remove a red-heavy part.`,
      )
    }
    if (injection.white < 0 && -injection.white > metrics.totalWhite) {
      return fail(
        `${injection.name} would remove ${-injection.white} white skull${
          -injection.white === 1 ? '' : 's'
        }, but only ${metrics.totalWhite} is displayed.`,
      )
    }
    if (injection.id === 'restore' && state.corpse.freshness >= 100) {
      warnings.push('The corpse is already at 100% freshness; only the decay multiplier changes.')
    }
    if (injection.id === 'restore' && state.corpse.greenSkullsOverride !== null) {
      warnings.push(
        'A manual green-skull override is active. Restore changes freshness and future decay, but burial whites stay at the override value.',
      )
    }
    return { valid: true, reason: null, warnings }
  }

  if (action.type === 'enhance') {
    const organ = state.tray.find((candidate) => candidate.id === action.organId)
    if (!organ) {
      return fail('Only an organ currently on the preparation tray can be enhanced.')
    }
    const eligibility = enhancementEligibility(
      organ,
      action.colour,
      options.betterSaveSoul ?? false,
    )
    if (!eligibility.eligible) {
      return fail(eligibility.reason ?? 'This organ cannot be enhanced.')
    }
    const current = action.colour === 'white' ? organ.white : organ.red
    if (!Number.isInteger(action.target)) {
      return fail('Enhancement target must be a whole number.')
    }
    if (action.target <= current) {
      return fail('Enhancement target must be higher than the current value.')
    }
    if (action.target > MAX_ENHANCED_SKULL_VALUE) {
      return fail(`Enhancements cap at +${MAX_ENHANCED_SKULL_VALUE} for this colour.`)
    }
    const cost = enhancementTotalCost(current, action.target)
    if (state.resources.sinShards < cost) {
      return fail(
        `This enhancement needs ${cost} Sin Shards, but only ${state.resources.sinShards} are available.`,
      )
    }
    return { valid: true, reason: null, warnings }
  }

  return { valid: true, reason: null, warnings }
}

export function applyAction(
  state: PreparationState,
  action: PreparationAction,
  _options: ActionOptions = {},
): PreparationState {
  const next = clonePreparation(state)

  if (action.type === 'extract') {
    const part = next.corpse.parts[action.family]
    if (!part) return next
    delete next.corpse.parts[action.family]
    next.tray.push({ ...part })
    return next
  }

  if (action.type === 'insert') {
    const index = next.tray.findIndex((organ) => organ.id === action.organId)
    if (index < 0) return next
    const [organ] = next.tray.splice(index, 1)
    if (organ) {
      next.corpse.parts[organ.family] = { ...organ }
    }
    return next
  }

  if (action.type === 'applyInjection') {
    const injection = INJECTION_BY_ID[action.injectionId]
    next.corpse.injections = [...next.corpse.injections, action.injectionId]
    next.resources.injections[action.injectionId] = Math.max(
      0,
      next.resources.injections[action.injectionId] - 1,
    )
    if (injection.freshnessEffect === 'restore') {
      next.corpse.freshness = clamp(next.corpse.freshness + 50, 0, 100)
      next.corpse.decayMultiplier *= 0.5
    }
    if (injection.freshnessEffect === 'preserve') {
      next.corpse.preserved = true
      next.corpse.decayMultiplier = 0
    }
    return next
  }

  if (action.type === 'enhance') {
    const organ = next.tray.find((candidate) => candidate.id === action.organId)
    if (!organ) return next
    const current = action.colour === 'white' ? organ.white : organ.red
    const cost = enhancementTotalCost(current, action.target)
    next.resources.sinShards = Math.max(0, next.resources.sinShards - cost)
    if (action.colour === 'white') {
      organ.white = action.target
    } else {
      organ.red = action.target
    }
    return next
  }

  if (action.type === 'recordMistake') {
    next.corpse.surgicalMistakes += 1
    return next
  }

  return next
}

export function applyActionUnchecked(
  state: PreparationState,
  action: PreparationAction,
): PreparationState {
  return applyAction(state, action, { betterSaveSoul: true })
}

export function calculateActionCost(
  action: PreparationAction,
  weights: CostWeights,
  state?: PreparationState,
): number {
  switch (action.type) {
    case 'extract':
      return weights.extraction
    case 'insert':
      return weights.insertion
    case 'applyInjection':
      return weights.injections[action.injectionId]
    case 'enhance': {
      const organ = state?.tray.find((candidate) => candidate.id === action.organId)
      if (!organ) return weights.enhancementPerShard
      const current = action.colour === 'white' ? organ.white : organ.red
      return weights.enhancementPerShard * enhancementTotalCost(current, action.target)
    }
    case 'recordMistake':
      return weights.mistake
  }
}

export function actionKey(action: PreparationAction): string {
  switch (action.type) {
    case 'extract':
      return `extract:${action.family}`
    case 'insert':
      return `insert:${action.organId}`
    case 'applyInjection':
      return `inject:${action.injectionId}`
    case 'enhance':
      return `enhance:${action.organId}:${action.colour}:${action.target}`
    case 'recordMistake':
      return 'mistake'
  }
}

export function describeAction(action: PreparationAction): string {
  switch (action.type) {
    case 'extract':
      return `Remove ${PART_BY_FAMILY[action.family].name.toLowerCase()}`
    case 'insert':
      return 'Insert organ from tray'
    case 'applyInjection':
      return `${INJECTION_BY_ID[action.injectionId].name} injection`
    case 'enhance':
      return `Enhance ${action.colour} skulls to +${action.target}`
    case 'recordMistake':
      return 'Record surgical mistake'
  }
}

export function describeActionDelta(action: PreparationAction, state: PreparationState): string {
  if (action.type === 'extract') {
    const part = state.corpse.parts[action.family]
    if (!part) return 'Part absent'
    return deltaLabel(-part.red, -part.white)
  }
  if (action.type === 'insert') {
    const organ = state.tray.find((candidate) => candidate.id === action.organId)
    return organ ? deltaLabel(organ.red, organ.white) : 'Organ not found'
  }
  if (action.type === 'applyInjection') {
    const injection = INJECTION_BY_ID[action.injectionId]
    if (injection.freshnessEffect === 'restore') return '+50 freshness, decay ×0.5'
    if (injection.freshnessEffect === 'preserve') return 'Stops future decay'
    return deltaLabel(injection.red, injection.white)
  }
  if (action.type === 'enhance') {
    const organ = state.tray.find((candidate) => candidate.id === action.organId)
    if (!organ) return 'Organ not found'
    const current = action.colour === 'white' ? organ.white : organ.red
    return `+${action.target - current} ${action.colour} on ${PART_BY_FAMILY[organ.family].name.toLowerCase()}`
  }
  return '+1 red, -1 white'
}

function deltaLabel(red: number, white: number): string {
  const parts: string[] = []
  if (red !== 0) parts.push(`${red > 0 ? '+' : ''}${red} red`)
  if (white !== 0) parts.push(`${white > 0 ? '+' : ''}${white} white`)
  return parts.length > 0 ? parts.join(', ') : 'No skull change'
}

export function finalizeResources(state: PreparationState): void {
  state.resources = cloneResources(state.resources)
  for (const injection of INJECTIONS) {
    state.resources.injections[injection.id] = Math.max(0, state.resources.injections[injection.id])
  }
}
