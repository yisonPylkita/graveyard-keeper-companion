import {
  applyAction,
  calculateActionCost,
  describeAction,
  describeActionDelta,
  validateAction,
  type PreparationAction,
} from '../domain/actions'
import {
  calculateCorpseMetrics,
  clonePreparation,
  createAdvancedPreparation,
  createOrgan,
  createQuickPreparation,
} from '../domain/corpse'
import { applyOptimizationPlan, type OptimizationPlan } from '../domain/optimization'
import type {
  DecorationConfiguration,
  Organ,
  OrganFamily,
  PreparationState,
  SavedCorpseSummary,
  UseIntent,
} from '../domain/types'
import { makeId } from '../domain/utils'
import { STANDARD_FAMILIES } from '../data/parts'
import { allDecorationIdsForDlc } from '../domain/graveyard'
import {
  DEFAULT_DECORATIONS,
  DEFAULT_DLC,
  DEFAULT_QUICK_INPUT,
  createPresetPreparation,
  defaultResources,
  type CalculatorPreset,
} from './presets'
import type {
  AppSettings,
  CalculatorBaseline,
  CalculatorSession,
  WorkshopHistoryEntry,
  WorkshopSession,
} from './types'
import { DEFAULT_COST_WEIGHTS } from '../domain/actions'

export function createDefaultSettings(): AppSettings {
  const dlc = { ...DEFAULT_DLC }
  return {
    dlc,
    unlockedDecorationIds: allDecorationIdsForDlc(dlc),
    defaultResources: defaultResources(),
    costWeights: structuredClone(DEFAULT_COST_WEIGHTS),
    display: {
      showSignedValues: false,
      showZombieDecimals: true,
      reducedMotion: false,
      compactNumbers: false,
    },
    progression: {
      hasCultist: false,
      churchRating: 30,
      moneyBonusPercent: 0,
      faithBonusPercent: 0,
    },
    optimizer: {
      maxActions: 60,
      maxStates: 160_000,
      timeLimitMs: 4_000,
    },
  }
}

export function baselineFromSession(session: {
  prep: PreparationState
  baseline: CalculatorBaseline
}): CalculatorBaseline {
  return structuredClone(session.baseline)
}

export function createDefaultBaseline(): CalculatorBaseline {
  return {
    signedRed: DEFAULT_QUICK_INPUT.signedRed,
    signedWhite: DEFAULT_QUICK_INPUT.signedWhite,
    freshness: DEFAULT_QUICK_INPUT.freshness ?? 100,
    greenSkullsOverride: null,
    appliedInjections: [],
    surgicalMistakes: 0,
    presentStandardFamilies: [...STANDARD_FAMILIES],
  }
}

export function createCalculatorSession(
  settings: AppSettings,
  options: {
    baseline?: Partial<CalculatorBaseline>
    decorations?: DecorationConfiguration
    useIntent?: UseIntent
    name?: string
    notes?: string
    resources?: PreparationState['resources']
  } = {},
): CalculatorSession {
  const baseline: CalculatorBaseline = {
    ...createDefaultBaseline(),
    ...options.baseline,
  }
  const prep = createQuickPreparation({
    signedRed: baseline.signedRed,
    signedWhite: baseline.signedWhite,
    freshness: baseline.freshness,
    greenSkullsOverride: baseline.greenSkullsOverride,
    appliedInjections: baseline.appliedInjections,
    surgicalMistakes: baseline.surgicalMistakes,
    presentStandardFamilies: baseline.presentStandardFamilies,
    resources: options.resources ?? settings.defaultResources,
  })
  return {
    baseline,
    prep,
    history: [prep],
    historyIndex: 0,
    log: [],
    decorations: options.decorations ?? { ...DEFAULT_DECORATIONS },
    useIntent: options.useIntent ?? 'burial',
    mode: 'quick',
    presetId: null,
    name: options.name ?? 'New corpse',
    notes: options.notes ?? '',
  }
}

export function createSessionFromPreset(
  preset: CalculatorPreset,
  _settings: AppSettings,
): CalculatorSession {
  const prep = createPresetPreparation(preset)
  const metrics = calculateCorpseMetrics(prep.corpse)
  const presentStandardFamilies = STANDARD_FAMILIES.filter((family) =>
    Boolean(prep.corpse.parts[family]),
  )
  const baseline: CalculatorBaseline = {
    signedRed: metrics.signedRed,
    signedWhite: metrics.signedWhite,
    freshness: metrics.freshness.freshness,
    greenSkullsOverride: prep.corpse.greenSkullsOverride,
    appliedInjections: [...prep.corpse.injections],
    surgicalMistakes: prep.corpse.surgicalMistakes,
    presentStandardFamilies,
  }
  return {
    baseline,
    prep,
    history: [prep],
    historyIndex: 0,
    log: [],
    decorations: { ...preset.decorations },
    useIntent: preset.useIntent,
    mode: preset.advancedPrep ? 'advanced' : 'quick',
    presetId: preset.id,
    name: preset.name,
    notes: preset.description,
  }
}

export function reinitializeCalculator(
  session: CalculatorSession,
  baseline: CalculatorBaseline,
): CalculatorSession {
  const prep = createQuickPreparation({
    ...baseline,
    resources: session.prep.resources,
  })
  return {
    ...session,
    baseline,
    prep,
    history: [prep],
    historyIndex: 0,
    log: [],
    mode: 'quick',
    presetId: null,
  }
}

export function calculateSessionSummary(session: CalculatorSession): SavedCorpseSummary {
  const metrics = calculateCorpseMetrics(session.prep.corpse)
  return {
    signedRed: metrics.signedRed,
    signedWhite: metrics.signedWhite,
    totalWhite: metrics.totalWhite,
    displayedRed: metrics.displayedRed,
    usableWhite: metrics.freshness.usableWhite,
    freshness: metrics.freshness.freshness,
    greenSkulls: metrics.freshness.greenSkulls,
  }
}

export function applyCalculatorAction(
  session: CalculatorSession,
  action: PreparationAction,
  settings: AppSettings,
): { session: CalculatorSession; error: string | null } {
  const current = session.history[session.historyIndex] ?? session.prep
  const validation = validateAction(current, action, {
    betterSaveSoul: settings.dlc.betterSaveSoul,
  })
  if (!validation.valid) {
    return { session, error: validation.reason ?? 'Action is not available.' }
  }
  const next = applyAction(current, action, {
    betterSaveSoul: settings.dlc.betterSaveSoul,
  })
  const history = [...session.history.slice(0, session.historyIndex + 1), next]
  return {
    session: {
      ...session,
      prep: next,
      history,
      historyIndex: history.length - 1,
      log: [
        ...session.log.slice(0, session.historyIndex),
        {
          action,
          label: describeAction(action),
          delta: describeActionDelta(action, current),
          relativeCost: calculateActionCost(action, settings.costWeights, current),
          timestamp: new Date().toISOString(),
        },
      ],
      presetId: null,
    },
    error: null,
  }
}

export function undoCalculator(session: CalculatorSession): CalculatorSession {
  if (session.historyIndex <= 0) return session
  const index = session.historyIndex - 1
  return {
    ...session,
    historyIndex: index,
    prep: session.history[index] ?? session.prep,
  }
}

export function redoCalculator(session: CalculatorSession): CalculatorSession {
  if (session.historyIndex >= session.history.length - 1) return session
  const index = session.historyIndex + 1
  return {
    ...session,
    historyIndex: index,
    prep: session.history[index] ?? session.prep,
  }
}

export function resetCalculatorSimulation(session: CalculatorSession): CalculatorSession {
  const initial = session.history[0] ?? session.prep
  return {
    ...session,
    prep: initial,
    history: [initial],
    historyIndex: 0,
    log: [],
  }
}

export function applyPlanToCalculator(
  session: CalculatorSession,
  plan: OptimizationPlan,
  settings: AppSettings,
): { session: CalculatorSession; error: string | null } {
  const current = session.history[session.historyIndex] ?? session.prep
  const result = applyOptimizationPlan(current, plan, {
    betterSaveSoul: settings.dlc.betterSaveSoul,
  })
  if (result.error) {
    return { session, error: result.error }
  }
  const baseHistory = session.history.slice(0, session.historyIndex + 1)
  const newHistory = [...baseHistory, ...result.snapshots.slice(1)]
  const newLog: CalculatorSession['log'] = []
  for (let index = 0; index < result.snapshots.length - 1; index += 1) {
    const step = plan.steps[index]
    if (!step) continue
    newLog.push({
      action: step.action,
      label: step.label,
      delta: step.delta,
      relativeCost: step.cost,
      timestamp: new Date().toISOString(),
    })
  }
  return {
    session: {
      ...session,
      prep: result.state,
      history: newHistory,
      historyIndex: newHistory.length - 1,
      log: [...session.log.slice(0, session.historyIndex), ...newLog],
      presetId: null,
    },
    error: null,
  }
}

export function resetStockForSession(
  session: CalculatorSession,
  resources: PreparationState['resources'],
): CalculatorSession {
  const prep = clonePreparation(session.prep)
  prep.resources = structuredClone(resources)
  return {
    ...session,
    prep,
    history: session.history.map((snapshot, index) =>
      index === session.historyIndex ? prep : snapshot,
    ),
  }
}

export function createWorkshopSession(
  settings: AppSettings,
  inventory: Organ[] = [],
): WorkshopSession {
  const prep = createAdvancedPreparation({
    parts: {},
    resources: settings.defaultResources,
  })
  return {
    prep,
    inventory: inventory.map((organ) => ({ ...organ })),
    history: [{ prep, inventory: inventory.map((organ) => ({ ...organ })) }],
    historyIndex: 0,
    selectedOrganId: null,
    log: [],
    name: 'Organ assembly',
  }
}

function pushWorkshopHistory(
  workshop: WorkshopSession,
  prep: PreparationState,
  inventory: Organ[],
  logEntry: string,
): WorkshopSession {
  const entry: WorkshopHistoryEntry = {
    prep: clonePreparation(prep),
    inventory: inventory.map((organ) => ({ ...organ })),
  }
  const history = [...workshop.history.slice(0, workshop.historyIndex + 1), entry]
  return {
    ...workshop,
    prep,
    inventory,
    history,
    historyIndex: history.length - 1,
    log: [...workshop.log.slice(0, workshop.historyIndex), logEntry],
  }
}

export function undoWorkshop(workshop: WorkshopSession): WorkshopSession {
  if (workshop.historyIndex <= 0) return workshop
  const index = workshop.historyIndex - 1
  const entry = workshop.history[index]
  if (!entry) return workshop
  return {
    ...workshop,
    prep: clonePreparation(entry.prep),
    inventory: entry.inventory.map((organ) => ({ ...organ })),
    historyIndex: index,
  }
}

export function redoWorkshop(workshop: WorkshopSession): WorkshopSession {
  if (workshop.historyIndex >= workshop.history.length - 1) return workshop
  const index = workshop.historyIndex + 1
  const entry = workshop.history[index]
  if (!entry) return workshop
  return {
    ...workshop,
    prep: clonePreparation(entry.prep),
    inventory: entry.inventory.map((organ) => ({ ...organ })),
    historyIndex: index,
  }
}

export function addWorkshopOrgan(
  workshop: WorkshopSession,
  input: { family: OrganFamily; red: number; white: number; dark: boolean },
): WorkshopSession {
  const organ = createOrgan({
    family: input.family,
    red: input.red,
    white: input.white,
    dark: input.dark,
  })
  const inventory = [...workshop.inventory, organ]
  return pushWorkshopHistory(workshop, workshop.prep, inventory, `Added ${organ.family} to storage`)
}

export function deleteWorkshopOrgan(workshop: WorkshopSession, organId: string): WorkshopSession {
  const inventory = workshop.inventory.filter((organ) => organ.id !== organId)
  return pushWorkshopHistory(workshop, workshop.prep, inventory, 'Removed organ from storage')
}

export function moveInventoryOrganToTray(
  workshop: WorkshopSession,
  organId: string,
): WorkshopSession {
  const organ = workshop.inventory.find((candidate) => candidate.id === organId)
  if (!organ) return workshop
  if (workshop.prep.tray.some((candidate) => candidate.family === organ.family)) {
    return workshop
  }
  const prep = clonePreparation(workshop.prep)
  prep.tray.push({ ...organ })
  const inventory = workshop.inventory.filter((candidate) => candidate.id !== organId)
  return pushWorkshopHistory(workshop, prep, inventory, 'Moved organ to preparation tray')
}

export function moveTrayOrganToInventory(
  workshop: WorkshopSession,
  organId: string,
): WorkshopSession {
  const organ = workshop.prep.tray.find((candidate) => candidate.id === organId)
  if (!organ) return workshop
  const prep = clonePreparation(workshop.prep)
  prep.tray = prep.tray.filter((candidate) => candidate.id !== organId)
  const inventory = [...workshop.inventory, { ...organ }]
  return pushWorkshopHistory(workshop, prep, inventory, 'Stored organ in inventory')
}

export function insertWorkshopOrgan(
  workshop: WorkshopSession,
  organId: string,
  settings: AppSettings,
): { workshop: WorkshopSession; error: string | null } {
  const fromInventory = workshop.inventory.find((organ) => organ.id === organId)
  const fromTray = workshop.prep.tray.find((organ) => organ.id === organId)
  const organ = fromInventory ?? fromTray
  if (!organ) return { workshop, error: 'Organ not found.' }
  if (workshop.prep.corpse.parts[organ.family]) {
    return {
      workshop,
      error: `The ${organ.family} slot is occupied. Remove the existing part first.`,
    }
  }
  let prep = clonePreparation(workshop.prep)
  if (fromInventory && !fromTray) {
    prep.tray.push({ ...organ })
  }
  const validation = validateAction(
    prep,
    { type: 'insert', organId },
    { betterSaveSoul: settings.dlc.betterSaveSoul },
  )
  if (!validation.valid) {
    return { workshop, error: validation.reason ?? 'Cannot insert organ.' }
  }
  prep = applyAction(
    prep,
    { type: 'insert', organId },
    {
      betterSaveSoul: settings.dlc.betterSaveSoul,
    },
  )
  const inventory = fromInventory
    ? workshop.inventory.filter((candidate) => candidate.id !== organId)
    : workshop.inventory
  const next = pushWorkshopHistory(
    workshop,
    prep,
    inventory,
    `Inserted ${organ.family} into assembly`,
  )
  return { workshop: next, error: null }
}

export function extractWorkshopOrgan(
  workshop: WorkshopSession,
  family: OrganFamily,
  settings: AppSettings,
): { workshop: WorkshopSession; error: string | null } {
  const validation = validateAction(
    workshop.prep,
    { type: 'extract', family },
    { betterSaveSoul: settings.dlc.betterSaveSoul },
  )
  if (!validation.valid) return { workshop, error: validation.reason }
  const prep = applyAction(
    workshop.prep,
    { type: 'extract', family },
    {
      betterSaveSoul: settings.dlc.betterSaveSoul,
    },
  )
  const next = pushWorkshopHistory(
    workshop,
    prep,
    workshop.inventory.map((organ) => ({ ...organ })),
    `Extracted ${family} to preparation tray`,
  )
  return { workshop: next, error: null }
}

export function enhanceWorkshopOrgan(
  workshop: WorkshopSession,
  organId: string,
  colour: 'red' | 'white',
  target: number,
  settings: AppSettings,
): { workshop: WorkshopSession; error: string | null } {
  const validation = validateAction(
    workshop.prep,
    { type: 'enhance', organId, colour, target },
    { betterSaveSoul: settings.dlc.betterSaveSoul },
  )
  if (!validation.valid) return { workshop, error: validation.reason }
  const prep = applyAction(
    workshop.prep,
    { type: 'enhance', organId, colour, target },
    {
      betterSaveSoul: settings.dlc.betterSaveSoul,
    },
  )
  const next = pushWorkshopHistory(
    workshop,
    prep,
    workshop.inventory.map((organ) => ({ ...organ })),
    `Enhanced ${colour} skulls to +${target}`,
  )
  return { workshop: next, error: null }
}

export function loadCalculatorIntoWorkshop(
  workshop: WorkshopSession,
  session: CalculatorSession,
): WorkshopSession {
  const prep = clonePreparation(session.prep)
  return {
    ...workshop,
    prep,
    history: [
      ...workshop.history.slice(0, workshop.historyIndex + 1),
      { prep, inventory: workshop.inventory.map((organ) => ({ ...organ })) },
    ],
    historyIndex: workshop.historyIndex + 1,
    log: [...workshop.log, `Loaded ${session.name} from calculator`],
    name: session.name,
  }
}

export function loadPresetIntoWorkshop(
  workshop: WorkshopSession,
  preset: CalculatorPreset,
): WorkshopSession {
  const prep = createPresetPreparation(preset)
  return {
    ...workshop,
    prep,
    history: [
      ...workshop.history.slice(0, workshop.historyIndex + 1),
      { prep, inventory: workshop.inventory.map((organ) => ({ ...organ })) },
    ],
    historyIndex: workshop.historyIndex + 1,
    log: [...workshop.log, `Loaded preset: ${preset.name}`],
    name: preset.name,
  }
}

export function clearWorkshopAssembly(
  workshop: WorkshopSession,
  settings: AppSettings,
): WorkshopSession {
  const prep = createAdvancedPreparation({ parts: {}, resources: workshop.prep.resources })
  void settings
  return {
    ...workshop,
    prep,
    history: [
      ...workshop.history.slice(0, workshop.historyIndex + 1),
      { prep, inventory: workshop.inventory.map((organ) => ({ ...organ })) },
    ],
    historyIndex: workshop.historyIndex + 1,
    log: [...workshop.log, 'Cleared assembly'],
    name: 'Organ assembly',
  }
}

export function makeOrganFromInventory(workshop: WorkshopSession, organId: string): Organ | null {
  return (
    workshop.inventory.find((organ) => organ.id === organId) ??
    workshop.prep.tray.find((organ) => organ.id === organId) ??
    null
  )
}

export function newOrganId(): string {
  return makeId('organ')
}

export function setWorkshopFreshness(
  workshop: WorkshopSession,
  freshness: number,
): WorkshopSession {
  const prep = clonePreparation(workshop.prep)
  prep.corpse.freshness = Math.max(0, Math.min(100, freshness))
  return pushWorkshopHistory(
    workshop,
    prep,
    workshop.inventory.map((organ) => ({ ...organ })),
    `Set assembly freshness to ${Math.round(freshness)}%`,
  )
}

export function buildWorkshopFromInventory(
  workshop: WorkshopSession,
  organIds: string[],
): WorkshopSession {
  const selected = organIds
    .map((id) => workshop.inventory.find((organ) => organ.id === id))
    .filter((organ): organ is Organ => Boolean(organ))
  const parts: Partial<Record<OrganFamily, Organ>> = {}
  for (const organ of selected) {
    if (!parts[organ.family]) parts[organ.family] = { ...organ }
  }
  const selectedIds = new Set(Object.values(parts).map((organ) => organ.id))
  const remaining = workshop.inventory.filter((organ) => !selectedIds.has(organ.id))
  const prep = createAdvancedPreparation({
    parts,
    resources: workshop.prep.resources,
  })
  return pushWorkshopHistory(
    workshop,
    prep,
    remaining,
    `Built assembly from ${selectedIds.size} stored organs`,
  )
}

export function suggestBestInventoryAssembly(inventory: Organ[]): {
  organIds: string[]
  organs: Organ[]
} {
  const byFamily = new Map<OrganFamily, Organ[]>()
  for (const organ of inventory) {
    const list = byFamily.get(organ.family) ?? []
    list.push(organ)
    byFamily.set(organ.family, list)
  }
  const selected: Organ[] = []
  for (const family of [
    ...STANDARD_FAMILIES,
    ...(['heart', 'brain', 'intestines'] as OrganFamily[]),
  ]) {
    const candidates = byFamily.get(family)
    if (!candidates || candidates.length === 0) continue
    const best = [...candidates].sort((a, b) => {
      if (a.white !== b.white) return b.white - a.white
      if (a.red !== b.red) return a.red - b.red
      if (a.dark !== b.dark) return a.dark ? 1 : -1
      return a.id.localeCompare(b.id)
    })[0]
    if (best) selected.push(best)
  }
  return { organIds: selected.map((organ) => organ.id), organs: selected }
}
