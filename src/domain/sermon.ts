import type { SermonPrayer, SermonQuality } from './types'

export const SERMON_PRAYERS: SermonPrayer[] = [
  {
    id: 'casual',
    name: 'Casual prayer',
    requirements: [10, 10, 10],
    moneyBonus: [0, 0, 0],
    faithBonus: [0, 0, 0],
    notes: 'Base sermon. No extra money or faith multiplier.',
  },
  {
    id: 'faith',
    name: 'Prayer for faith',
    requirements: [10, 20, 50],
    moneyBonus: [20, 20, 20],
    faithBonus: [50, 100, 150],
    notes: 'Also gives 1/2/3 Faith items at copper/silver/gold.',
  },
  {
    id: 'donations',
    name: 'Prayer for donations',
    requirements: [10, 20, 50],
    moneyBonus: [50, 100, 150],
    faithBonus: [20, 20, 20],
    notes: 'Also gives 1/2/3 Faith items at copper/silver/gold.',
  },
  {
    id: 'combo',
    name: 'Combo prayer',
    requirements: [15, 30, 60],
    moneyBonus: [50, 100, 150],
    faithBonus: [50, 100, 150],
    notes: 'Combines the money and faith bonuses.',
  },
  {
    id: 'prosperity',
    name: 'Prayer for prosperity',
    requirements: [10, 20, 30],
    moneyBonus: [25, 25, 25],
    faithBonus: [25, 25, 25],
    notes: 'Grants a Blessing of Commerce; the blessing is not included in this estimate.',
  },
  {
    id: 'repose',
    name: 'Prayer for repose',
    requirements: [20, 40, 50],
    moneyBonus: [25, 50, 75],
    faithBonus: [10, 10, 10],
    notes: 'Affects corpse important-part variance; effect is not modelled.',
  },
  {
    id: 'repentance',
    name: 'Prayer for repentance',
    requirements: [10, 20, 40],
    moneyBonus: [10, 10, 10],
    faithBonus: [25, 50, 75],
    notes: 'Confessional-fill effect is not modelled.',
  },
]

export const SERMON_QUALITY_INDEX: Record<SermonQuality, 0 | 1 | 2> = {
  copper: 0,
  silver: 1,
  gold: 2,
}

export interface SermonInput {
  graveyardRating: number
  churchRating: number
  prayerId: string
  quality: SermonQuality
  moneyBonusPercent: number
  faithBonusPercent: number
}

export interface SermonEstimate {
  baseDonationCopper: number
  estimatedDonationCopper: number
  estimatedFaith: number
  prayer: SermonPrayer
  requiredChurchRating: number
  successAssumed: boolean
  successLikely: boolean
  moneyMultiplier: number
  faithMultiplier: number
}

export function estimateSermon(input: SermonInput): SermonEstimate {
  const prayer = SERMON_PRAYERS.find((candidate) => candidate.id === input.prayerId)
  if (!prayer) {
    throw new Error(`Unknown prayer: ${input.prayerId}`)
  }
  const index = SERMON_QUALITY_INDEX[input.quality]
  const graveyard = Math.max(0, input.graveyardRating)
  const baseDonationCopper = Math.floor(graveyard * 3)
  const prayerMoneyBonus = prayer.moneyBonus[index] / 100
  const prayerFaithBonus = prayer.faithBonus[index] / 100
  const moneyMultiplier = 1 + prayerMoneyBonus + input.moneyBonusPercent / 100
  const faithMultiplier = 1 + prayerFaithBonus + input.faithBonusPercent / 100
  const requiredChurchRating = prayer.requirements[index]
  return {
    baseDonationCopper,
    estimatedDonationCopper: Math.max(0, Math.floor(baseDonationCopper * moneyMultiplier)),
    estimatedFaith: Math.max(0, (Math.max(0, input.churchRating) / 5) * faithMultiplier),
    prayer,
    requiredChurchRating,
    successAssumed: true,
    successLikely: input.churchRating >= requiredChurchRating,
    moneyMultiplier,
    faithMultiplier,
  }
}

export function copperToParts(copper: number): {
  gold: number
  silver: number
  copper: number
  negative: boolean
} {
  const rounded = Math.round(copper)
  const negative = rounded < 0
  let remaining = Math.abs(rounded)
  const gold = Math.floor(remaining / 10000)
  remaining -= gold * 10000
  const silver = Math.floor(remaining / 100)
  remaining -= silver * 100
  return { gold, silver, copper: remaining, negative }
}

export function formatCopper(copper: number): string {
  const parts = copperToParts(copper)
  const sign = parts.negative ? '-' : ''
  const segments: string[] = []
  if (parts.gold > 0) segments.push(`${parts.gold}g`)
  if (parts.silver > 0) segments.push(`${parts.silver}s`)
  if (parts.copper > 0 || segments.length === 0) segments.push(`${parts.copper}c`)
  return `${sign}${segments.join(' ')}`
}
