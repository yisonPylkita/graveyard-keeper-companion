import type { InjectionId, OrganFamily } from '../domain/types'

export interface PartDefinition {
  family: OrganFamily
  name: string
  red: number
  white: number
  removable: boolean
  variable: boolean
  enhanceable: boolean
  description: string
}

export const PART_DEFINITIONS: PartDefinition[] = [
  {
    family: 'skull',
    name: 'Skull',
    red: -1,
    white: 0,
    removable: true,
    variable: false,
    enhanceable: false,
    description: 'The skull contributes -1 red while inside the body.',
  },
  {
    family: 'bone',
    name: 'Bone',
    red: 0,
    white: 0,
    removable: true,
    variable: false,
    enhanceable: false,
    description: 'Bone has no skull contribution, but may carry a repair cost.',
  },
  {
    family: 'flesh',
    name: 'Flesh',
    red: 0,
    white: 1,
    removable: true,
    variable: false,
    enhanceable: true,
    description: 'Flesh contributes +1 white. Removing it costs one white skull.',
  },
  {
    family: 'skin',
    name: 'Skin',
    red: -1,
    white: 1,
    removable: true,
    variable: false,
    enhanceable: true,
    description: 'Skin contributes -1 red and +1 white.',
  },
  {
    family: 'blood',
    name: 'Blood',
    red: 1,
    white: -1,
    removable: true,
    variable: false,
    enhanceable: true,
    description: 'Blood contributes +1 red and -1 white. Removing it improves both totals.',
  },
  {
    family: 'fat',
    name: 'Fat',
    red: 1,
    white: -1,
    removable: true,
    variable: false,
    enhanceable: true,
    description: 'Fat contributes +1 red and -1 white. Removing it improves both totals.',
  },
  {
    family: 'heart',
    name: 'Heart',
    red: 0,
    white: 0,
    removable: true,
    variable: true,
    enhanceable: true,
    description: 'Important organ. Values vary and are hidden without the Cultist perk.',
  },
  {
    family: 'brain',
    name: 'Brain',
    red: 0,
    white: 0,
    removable: true,
    variable: true,
    enhanceable: true,
    description: 'Important organ. Values vary and are hidden without the Cultist perk.',
  },
  {
    family: 'intestines',
    name: 'Intestines',
    red: 0,
    white: 0,
    removable: true,
    variable: true,
    enhanceable: true,
    description: 'Important organ. Values vary and are hidden without the Cultist perk.',
  },
]

export const STANDARD_FAMILIES: OrganFamily[] = ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat']
export const VARIABLE_FAMILIES: OrganFamily[] = ['heart', 'brain', 'intestines']
export const ALL_FAMILIES: OrganFamily[] = [...STANDARD_FAMILIES, ...VARIABLE_FAMILIES]
export const ENHANCEABLE_FAMILIES: OrganFamily[] = [
  'blood',
  'fat',
  'flesh',
  'skin',
  'heart',
  'brain',
  'intestines',
]

export const PART_BY_FAMILY = Object.fromEntries(
  PART_DEFINITIONS.map((part) => [part.family, part]),
) as Record<OrganFamily, PartDefinition>

export interface InjectionDefinition {
  id: InjectionId
  name: string
  red: number
  white: number
  description: string
  relativeCost: number
  freshnessEffect: 'none' | 'restore' | 'preserve'
}

export const INJECTIONS: InjectionDefinition[] = [
  {
    id: 'lye',
    name: 'Lye',
    red: 1,
    white: 1,
    description: 'Adds one red and one white skull.',
    relativeCost: 2,
    freshnessEffect: 'none',
  },
  {
    id: 'glue',
    name: 'Glue',
    red: 0,
    white: 1,
    description: 'Adds one white skull.',
    relativeCost: 2,
    freshnessEffect: 'none',
  },
  {
    id: 'silver',
    name: 'Silver',
    red: -1,
    white: 1,
    description:
      'Removes one red skull and adds one white skull. Requires one displayed red skull.',
    relativeCost: 3,
    freshnessEffect: 'none',
  },
  {
    id: 'gold',
    name: 'Gold',
    red: -2,
    white: 2,
    description:
      'Removes two red skulls and adds two white skulls. Requires two displayed red skulls.',
    relativeCost: 5,
    freshnessEffect: 'none',
  },
  {
    id: 'dark',
    name: 'Dark',
    red: 2,
    white: 0,
    description: 'Adds two red skulls. Useful for enabling Silver and Gold.',
    relativeCost: 2,
    freshnessEffect: 'none',
  },
  {
    id: 'acid',
    name: 'Acid',
    red: -1,
    white: -1,
    description: 'Removes one red and one white skull. Requires both displayed colours.',
    relativeCost: 2,
    freshnessEffect: 'none',
  },
  {
    id: 'restore',
    name: 'Restore',
    red: 0,
    white: 0,
    description:
      'Adds 50 freshness points (capped at 100) and halves the remaining decay multiplier.',
    relativeCost: 3,
    freshnessEffect: 'restore',
  },
  {
    id: 'preservative',
    name: 'Preservative',
    red: 0,
    white: 0,
    description: 'Stops future decay. Does not change current skulls or freshness.',
    relativeCost: 3,
    freshnessEffect: 'preserve',
  },
]

export const INJECTION_BY_ID = Object.fromEntries(
  INJECTIONS.map((injection) => [injection.id, injection]),
) as Record<InjectionId, InjectionDefinition>

export const DEFAULT_INJECTION_STOCK: Record<InjectionId, number> = {
  lye: 5,
  glue: 5,
  silver: 5,
  gold: 5,
  dark: 3,
  acid: 2,
  restore: 3,
  preservative: 3,
}

export const DEFAULT_INJECTION_WEIGHTS: Record<InjectionId, number> = Object.fromEntries(
  INJECTIONS.map((injection) => [injection.id, injection.relativeCost]),
) as Record<InjectionId, number>
