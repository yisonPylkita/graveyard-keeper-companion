import {
  ALL_FAMILIES,
  DEFAULT_INJECTION_STOCK,
  INJECTION_BY_ID,
  INJECTIONS,
  PART_BY_FAMILY,
  STANDARD_FAMILIES,
} from '../data/parts'
import type {
  CorpseMetrics,
  CorpseState,
  FreshnessResult,
  InjectionId,
  Organ,
  OrganFamily,
  PreparationState,
  ResourceInventory,
  SkullBalance,
} from './types'
import { clamp, makeId, sanitizeInteger } from './utils'

export const MAX_FRESHNESS = 100
export const RESURRECTION_FRESHNESS_THRESHOLD = 90

export function createOrgan(input: {
  family: OrganFamily
  red: number
  white: number
  dark?: boolean
  label?: string
  id?: string
}): Organ {
  return {
    id: input.id ?? makeId(`organ-${input.family}`),
    family: input.family,
    red: sanitizeInteger(input.red, 0),
    white: sanitizeInteger(input.white, 0),
    dark: input.dark ?? false,
    ...(input.label ? { label: input.label } : {}),
  }
}

export function createStandardOrgan(family: OrganFamily): Organ {
  const part = PART_BY_FAMILY[family]
  if (!part) {
    throw new Error(`Unknown body part family: ${family}`)
  }
  return createOrgan({
    family,
    red: part.red,
    white: part.white,
    id: `standard-${family}`,
    label: part.name,
  })
}

export function createEmptyResources(): ResourceInventory {
  return {
    injections: { ...DEFAULT_INJECTION_STOCK },
    sinShards: 0,
  }
}

export function calculateSignedSkulls(corpse: CorpseState): SkullBalance {
  let red = corpse.unresolved.red
  let white = corpse.unresolved.white

  for (const family of ALL_FAMILIES) {
    const part = corpse.parts[family]
    if (part) {
      red += part.red
      white += part.white
    }
  }

  for (const injectionId of corpse.injections) {
    const injection = INJECTION_BY_ID[injectionId]
    red += injection.red
    white += injection.white
  }

  red += corpse.surgicalMistakes
  white -= corpse.surgicalMistakes

  return { red, white }
}

export function calculateFreshness(corpse: CorpseState, totalWhite: number): FreshnessResult {
  const rawFreshness = clamp(Number.isFinite(corpse.freshness) ? corpse.freshness : 100, 0, 100)
  const roundedFreshness = Math.ceil(rawFreshness)
  const effectiveFreshness = roundedFreshness > 90 ? 100 : roundedFreshness
  const positiveWhite = Math.max(0, totalWhite)
  const automaticUsable = Math.floor((positiveWhite * effectiveFreshness) / 100)
  const manualOverride = corpse.greenSkullsOverride !== null

  let usableWhite = automaticUsable
  let greenSkulls = positiveWhite - automaticUsable

  if (manualOverride) {
    const override = clamp(
      Math.trunc(corpse.greenSkullsOverride ?? 0),
      0,
      Math.max(0, positiveWhite),
    )
    greenSkulls = override
    usableWhite = Math.max(0, positiveWhite - override)
  }

  return {
    freshness: rawFreshness,
    roundedFreshness,
    effectiveFreshness,
    usableWhite,
    lostWhite: Math.max(0, positiveWhite - usableWhite),
    greenSkulls,
    manualOverride,
    resurrectionEligible: rawFreshness >= RESURRECTION_FRESHNESS_THRESHOLD,
  }
}

export function calculateCorpseMetrics(corpse: CorpseState): CorpseMetrics {
  const signed = calculateSignedSkulls(corpse)
  const displayedRed = Math.max(0, signed.red)
  const totalWhite = Math.max(0, signed.white)
  return {
    signedRed: signed.red,
    signedWhite: signed.white,
    displayedRed,
    totalWhite,
    freshness: calculateFreshness(corpse, totalWhite),
  }
}

export interface QuickCorpseInput {
  signedRed: number
  signedWhite: number
  freshness: number
  greenSkullsOverride?: number | null
  appliedInjections?: InjectionId[]
  surgicalMistakes?: number
  presentStandardFamilies?: OrganFamily[]
  resources?: ResourceInventory
}

export function createQuickPreparation(input: QuickCorpseInput): PreparationState {
  const present = new Set(input.presentStandardFamilies ?? STANDARD_FAMILIES)
  const parts: Partial<Record<OrganFamily, Organ>> = {}
  const tray: Organ[] = []

  for (const family of STANDARD_FAMILIES) {
    if (present.has(family)) {
      parts[family] = createStandardOrgan(family)
    } else {
      tray.push(createStandardOrgan(family))
    }
  }

  const appliedInjections = [...new Set(input.appliedInjections ?? [])]
  const mistakes = Math.max(0, Math.trunc(input.surgicalMistakes ?? 0))
  const resources = input.resources ?? createEmptyResources()
  const injectionRed = appliedInjections.reduce((total, id) => total + INJECTION_BY_ID[id].red, 0)
  const injectionWhite = appliedInjections.reduce(
    (total, id) => total + INJECTION_BY_ID[id].white,
    0,
  )

  let partRed = 0
  let partWhite = 0
  for (const family of STANDARD_FAMILIES) {
    const part = parts[family]
    if (part) {
      partRed += part.red
      partWhite += part.white
    }
  }

  const signedRed = sanitizeInteger(input.signedRed, 0, -60, 60)
  const signedWhite = sanitizeInteger(input.signedWhite, 0, -60, 60)
  const unresolved = {
    red: signedRed - partRed - injectionRed - mistakes,
    white: signedWhite - partWhite - injectionWhite + mistakes,
  }

  const hasPreservative = appliedInjections.includes('preservative')
  const hasRestore = appliedInjections.includes('restore')
  const decayMultiplier = hasPreservative ? 0 : hasRestore ? 0.5 : 1

  return {
    corpse: {
      parts,
      unresolved,
      injections: appliedInjections,
      surgicalMistakes: mistakes,
      freshness: clamp(input.freshness, 0, 100),
      preserved: hasPreservative,
      decayMultiplier,
      greenSkullsOverride: input.greenSkullsOverride ?? null,
    },
    tray,
    resources: cloneResources(resources),
  }
}

export function createAdvancedPreparation(input: {
  parts: Partial<Record<OrganFamily, Organ>>
  tray?: Organ[]
  freshness?: number
  injections?: InjectionId[]
  mistakes?: number
  resources?: ResourceInventory
  unresolved?: SkullBalance
}): PreparationState {
  return {
    corpse: {
      parts: { ...input.parts },
      unresolved: input.unresolved ?? { red: 0, white: 0 },
      injections: [...new Set(input.injections ?? [])],
      surgicalMistakes: Math.max(0, Math.trunc(input.mistakes ?? 0)),
      freshness: clamp(input.freshness ?? 100, 0, 100),
      preserved: (input.injections ?? []).includes('preservative'),
      decayMultiplier: (input.injections ?? []).includes('preservative')
        ? 0
        : (input.injections ?? []).includes('restore')
          ? 0.5
          : 1,
      greenSkullsOverride: null,
    },
    tray: (input.tray ?? []).map((organ) => ({ ...organ })),
    resources: cloneResources(input.resources ?? createEmptyResources()),
  }
}

export function cloneOrgan(organ: Organ): Organ {
  return { ...organ }
}

export function cloneResources(resources: ResourceInventory): ResourceInventory {
  return {
    injections: { ...resources.injections },
    sinShards: resources.sinShards,
  }
}

export function clonePreparation(state: PreparationState): PreparationState {
  const parts: Partial<Record<OrganFamily, Organ>> = {}
  for (const family of ALL_FAMILIES) {
    const part = state.corpse.parts[family]
    if (part) parts[family] = cloneOrgan(part)
  }
  return {
    corpse: {
      parts,
      unresolved: { ...state.corpse.unresolved },
      injections: [...state.corpse.injections],
      surgicalMistakes: state.corpse.surgicalMistakes,
      freshness: state.corpse.freshness,
      preserved: state.corpse.preserved,
      decayMultiplier: state.corpse.decayMultiplier,
      greenSkullsOverride: state.corpse.greenSkullsOverride,
    },
    tray: state.tray.map(cloneOrgan),
    resources: cloneResources(state.resources),
  }
}

export function getTotalWhite(state: PreparationState): number {
  return Math.max(0, calculateSignedSkulls(state.corpse).white)
}

export function getDisplayedRed(state: PreparationState): number {
  return Math.max(0, calculateSignedSkulls(state.corpse).red)
}

export function findTrayOrgan(state: PreparationState, organId: string): Organ | undefined {
  return state.tray.find((organ) => organ.id === organId)
}

export function countPresentFamilies(state: PreparationState): number {
  return ALL_FAMILIES.filter((family) => Boolean(state.corpse.parts[family])).length
}

export function injectionStockLabel(state: PreparationState): string {
  return INJECTIONS.map((injection) => {
    const count = state.resources.injections[injection.id]
    return `${injection.name}: ${count}`
  }).join(' · ')
}
