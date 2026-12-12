import type {
  DecorationConfiguration,
  DlcSettings,
  PreparationState,
  UseIntent,
} from '../domain/types'
import { createAdvancedPreparation, createOrgan, createQuickPreparation } from '../domain/corpse'
import type { QuickCorpseInput } from '../domain/corpse'
import { DEFAULT_INJECTION_STOCK } from '../data/parts'
import { allDecorationIdsForDlc } from '../domain/graveyard'

export interface CalculatorPreset {
  id: string
  name: string
  tagline: string
  description: string
  useIntent: UseIntent
  decorations: DecorationConfiguration
  dlc?: Partial<DlcSettings>
  objective?: string
  advancedPrep?: () => PreparationState
  quickInput?: QuickCorpseInput
  notes: string[]
}

export const DEFAULT_DLC: DlcSettings = {
  breakingDead: true,
  strangerSins: true,
  gameOfCrone: true,
  betterSaveSoul: true,
}

export const DEFAULT_DECORATIONS: DecorationConfiguration = {
  headstoneId: 'gravestone',
  fenceId: 'stone-grave-fence',
  headstoneCondition: 100,
  fenceCondition: 100,
  priestessRing: false,
}

export const DEFAULT_QUICK_INPUT: QuickCorpseInput = {
  signedRed: 2,
  signedWhite: 5,
  freshness: 100,
  greenSkullsOverride: null,
  appliedInjections: [],
  surgicalMistakes: 0,
}

export function defaultUnlockedDecorations(dlc: DlcSettings = DEFAULT_DLC): string[] {
  return allDecorationIdsForDlc(dlc)
}

export function defaultResources() {
  return {
    injections: { ...DEFAULT_INJECTION_STOCK },
    sinShards: 100,
  }
}

export function createPresetPreparation(preset: CalculatorPreset): PreparationState {
  if (preset.advancedPrep) {
    return preset.advancedPrep()
  }
  return createQuickPreparation({
    ...(preset.quickInput ?? DEFAULT_QUICK_INPUT),
    resources: defaultResources(),
  })
}

export const PRESETS: CalculatorPreset[] = [
  {
    id: 'early-game',
    name: 'Early-game corpse',
    tagline: '2 red · 5 white · 100% fresh',
    description:
      'A typical first corpse with basic stone decorations. Removing blood and fat is usually the strongest cheap improvement.',
    useIntent: 'burial',
    decorations: { ...DEFAULT_DECORATIONS },
    quickInput: {
      signedRed: 2,
      signedWhite: 5,
      freshness: 100,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'burial-max',
    notes: [
      'Early game: favour blood and fat extraction over expensive injections.',
      'Do not chase quality beyond the decorations you can build.',
    ],
  },
  {
    id: 'standard-12',
    name: 'Standard 12-skull candidate',
    tagline: '4 red · 5 white · full injection path',
    description:
      'The canonical 4-red / 5-white body. Lye, Glue, Silver, Gold, then remove blood and fat reaches 0 red / 12 white.',
    useIntent: 'burial',
    decorations: {
      headstoneId: 'marble-sculpture',
      fenceId: 'marble-grave-fence-ii',
      headstoneCondition: 100,
      fenceCondition: 100,
      priestessRing: false,
    },
    quickInput: {
      signedRed: 4,
      signedWhite: 5,
      freshness: 100,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'burial-max',
    notes: [
      'The four beneficial injections add net +5 white and -2 red.',
      'Blood and fat extraction adds another +2 white and -2 red.',
    ],
  },
  {
    id: 'high-red',
    name: 'High-red corpse',
    tagline: '6 red · 5 white',
    description:
      'A corpse with too much red for direct burial. Use temporary parts, Lye or Dark to unlock Silver and Gold, then strip red-heavy parts.',
    useIntent: 'burial',
    decorations: { ...DEFAULT_DECORATIONS },
    quickInput: {
      signedRed: 6,
      signedWhite: 5,
      freshness: 100,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'burial-max',
    notes: [
      'Important organs can carry hidden negative red. Remove the right one to make Gold legal.',
    ],
  },
  {
    id: 'decomposed',
    name: 'Decomposed corpse',
    tagline: '2 red · 8 white · 65% fresh',
    description:
      'A body that sat too long. Compare Restore, burial with fewer usable whites and cremation. Underlying whites still count for zombies.',
    useIntent: 'burial',
    decorations: { ...DEFAULT_DECORATIONS },
    quickInput: {
      signedRed: 2,
      signedWhite: 8,
      freshness: 65,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'burial-current',
    notes: [
      'Restore adds 50 freshness points and halves the remaining decay multiplier.',
      'Green skulls reduce burial whites but not zombie efficiency.',
    ],
  },
  {
    id: 'hidden-negative',
    name: 'Hidden negative red',
    tagline: 'Displays 0 red · signed red -2',
    description:
      'A corpse displaying zero red skulls can still have a negative signed balance. Those hidden negatives never become positive grave points.',
    useIntent: 'burial',
    decorations: {
      headstoneId: 'stone-cross-ii',
      fenceId: 'stone-grave-fence-ii',
      headstoneCondition: 100,
      fenceCondition: 100,
      priestessRing: false,
    },
    quickInput: {
      signedRed: -2,
      signedWhite: 5,
      freshness: 100,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'burial-max',
    notes: ['Lye raises signed red from -2 to -1 while displayed red stays at zero.'],
  },
  {
    id: 'zombie',
    name: 'Zombie candidate',
    tagline: '5 red · 12 white · 95% fresh',
    description:
      'Red skulls do not reduce zombie efficiency. This candidate keeps high white potential and enough freshness to resurrect.',
    useIntent: 'zombie',
    decorations: { ...DEFAULT_DECORATIONS },
    dlc: { breakingDead: true },
    quickInput: {
      signedRed: 5,
      signedWhite: 12,
      freshness: 95,
      appliedInjections: [],
      presentStandardFamilies: ['skull', 'bone', 'flesh', 'skin', 'blood', 'fat'],
    },
    objective: 'zombie',
    notes: ['Zombie efficiency uses total white skulls, not freshness-adjusted burial whites.'],
  },
  {
    id: 'perfect-26',
    name: 'Perfect 26-skull assembly',
    tagline: '2 red · 21 white before embalming',
    description:
      'Seven parts at +3 white plus four injections. This assembly is ready for Lye, Glue, Silver and Gold to reach 0 red / 26 white.',
    useIntent: 'burial',
    decorations: {
      headstoneId: 'marble-sculpture-vi',
      fenceId: 'marble-grave-fence-viii',
      headstoneCondition: 100,
      fenceCondition: 100,
      priestessRing: false,
    },
    objective: 'burial-max',
    dlc: { gameOfCrone: true, betterSaveSoul: true },
    advancedPrep: () => {
      const preparation = createAdvancedPreparation({
        parts: {
          skull: createOrgan({ family: 'skull', red: -1, white: 0, label: 'Skull' }),
          bone: createOrgan({ family: 'bone', red: 0, white: 0, label: 'Bone' }),
          flesh: createOrgan({ family: 'flesh', red: 0, white: 3, label: 'Enhanced flesh' }),
          skin: createOrgan({ family: 'skin', red: -1, white: 3, label: 'Enhanced skin' }),
          blood: createOrgan({ family: 'blood', red: 1, white: 3, label: 'Enhanced blood' }),
          fat: createOrgan({ family: 'fat', red: 1, white: 3, label: 'Enhanced fat' }),
          heart: createOrgan({ family: 'heart', red: 0, white: 3, label: 'Enhanced heart' }),
          brain: createOrgan({ family: 'brain', red: 0, white: 3, label: 'Enhanced brain' }),
          intestines: createOrgan({
            family: 'intestines',
            red: 2,
            white: 3,
            label: 'Enhanced intestines',
          }),
        },
      })
      preparation.resources = defaultResources()
      return preparation
    },
    notes: [
      'Seven enhanced parts provide 21 white skulls. Lye, Glue, Silver and Gold provide the last five.',
      'Blood and fat are enhanced and kept; do not permanently remove them from a perfect endgame corpse.',
      'This preset uses hypothetical +3 white important organs. Real important organs vary.',
    ],
  },
]

export const PRESET_BY_ID = Object.fromEntries(
  PRESETS.map((preset) => [preset.id, preset]),
) as Record<string, CalculatorPreset>

export function allUnlockedForDlc(dlc: DlcSettings): string[] {
  return allDecorationIdsForDlc(dlc)
}
