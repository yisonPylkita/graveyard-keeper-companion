import { ENHANCEABLE_FAMILIES } from '../data/parts'
import type { Organ } from './types'
import { roundTo } from './utils'

export const MAX_ENHANCED_SKULL_VALUE = 3

export function enhancementStepCost(currentValue: number): number {
  return Math.max(0, Math.trunc(currentValue)) + 2
}

export function enhancementTotalCost(currentValue: number, targetValue: number): number {
  const current = Math.trunc(currentValue)
  const target = Math.trunc(targetValue)
  if (!Number.isFinite(current) || !Number.isFinite(target)) return 0
  if (target <= current) return 0
  let total = 0
  for (let value = current; value < Math.min(target, MAX_ENHANCED_SKULL_VALUE); value += 1) {
    total += enhancementStepCost(value)
  }
  return total
}

export interface EnhancementEligibility {
  eligible: boolean
  reason: string | null
  maxTarget: number
  costToMax: number
  nextCost: number | null
}

export function enhancementEligibility(
  organ: Pick<Organ, 'family' | 'red' | 'white' | 'dark'>,
  colour: 'red' | 'white',
  betterSaveSoul: boolean,
): EnhancementEligibility {
  const current = colour === 'white' ? organ.white : organ.red
  if (!betterSaveSoul) {
    return {
      eligible: false,
      reason: 'Requires the Better Save Soul DLC and Organ Workbench.',
      maxTarget: current,
      costToMax: 0,
      nextCost: null,
    }
  }
  if (!ENHANCEABLE_FAMILIES.includes(organ.family)) {
    return {
      eligible: false,
      reason:
        organ.family === 'skull' || organ.family === 'bone'
          ? `${organ.family === 'skull' ? 'Skulls' : 'Bones'} cannot be enhanced.`
          : 'This body part cannot be enhanced.',
      maxTarget: current,
      costToMax: 0,
      nextCost: null,
    }
  }
  if (organ.dark) {
    return {
      eligible: false,
      reason: 'Dark organs cannot be enhanced with Sin Shards.',
      maxTarget: current,
      costToMax: 0,
      nextCost: null,
    }
  }
  if (current >= MAX_ENHANCED_SKULL_VALUE) {
    return {
      eligible: false,
      reason: `This colour is already at the enhancement cap of +${MAX_ENHANCED_SKULL_VALUE}.`,
      maxTarget: current,
      costToMax: 0,
      nextCost: null,
    }
  }
  return {
    eligible: true,
    reason: null,
    maxTarget: MAX_ENHANCED_SKULL_VALUE,
    costToMax: enhancementTotalCost(current, MAX_ENHANCED_SKULL_VALUE),
    nextCost: enhancementStepCost(current),
  }
}

export function describeEnhancementCost(currentValue: number, targetValue: number): string {
  const steps: string[] = []
  for (let value = Math.trunc(currentValue); value < Math.trunc(targetValue); value += 1) {
    steps.push(`${enhancementStepCost(value)}`)
  }
  const total = enhancementTotalCost(currentValue, targetValue)
  return `${steps.join(' + ')} = ${total} Sin Shards`
}

export function enhanceOrganValues(
  organ: Organ,
  colour: 'red' | 'white',
  targetValue: number,
): Organ {
  const value = colour === 'white' ? organ.white : organ.red
  if (targetValue <= value || targetValue > MAX_ENHANCED_SKULL_VALUE) {
    return { ...organ }
  }
  return {
    ...organ,
    [colour]: roundTo(targetValue, 0),
  }
}
