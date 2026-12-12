import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { DECORATIONS } from '../data/decorations'
import { DEFAULT_INJECTION_STOCK, INJECTION_BY_ID, INJECTIONS } from '../data/parts'
import { STANDARD_FAMILIES } from '../data/parts'
import { clonePreparation, createQuickPreparation } from '../domain/corpse'
import { DEFAULT_COST_WEIGHTS } from '../domain/actions'
import type { DlcId, InjectionId, Organ, OrganFamily, PreparationState } from '../domain/types'
import type {
  AppData,
  AppSettings,
  CalculatorBaseline,
  CalculatorSession,
  NonGraveEntry,
  SavedCorpse,
  SavedGrave,
  WorkshopSession,
  ZombieCandidate,
} from '../state/types'
import {
  createCalculatorSession,
  createDefaultSettings,
  createWorkshopSession,
} from '../state/sessions'
import { allDecorationIdsForDlc } from '../domain/graveyard'

export const STORAGE_KEY = 'gkc:state:v1'
export const BACKUP_KEY_PREFIX = 'gkc:corrupt:'
export const SCHEMA_VERSION = 1

export function createInitialData(): AppData {
  const settings = createDefaultSettings()
  const calculator = createCalculatorSession(settings)
  const workshop = createWorkshopSession(settings)
  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    calculator,
    workshop,
    savedCorpses: [],
    savedGraves: [],
    zombieCandidates: [],
    nonGraveEntries: [],
    lastUpdated: new Date().toISOString(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, finiteNumber(value, fallback)))
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

function sanitizeDlc(value: unknown): AppSettings['dlc'] {
  const input = isRecord(value) ? value : {}
  return {
    breakingDead: typeof input.breakingDead === 'boolean' ? input.breakingDead : true,
    strangerSins: typeof input.strangerSins === 'boolean' ? input.strangerSins : true,
    gameOfCrone: typeof input.gameOfCrone === 'boolean' ? input.gameOfCrone : true,
    betterSaveSoul: typeof input.betterSaveSoul === 'boolean' ? input.betterSaveSoul : true,
  }
}

function sanitizeSettings(raw: unknown): AppSettings {
  const defaults = createDefaultSettings()
  if (!isRecord(raw)) return defaults
  const dlc = sanitizeDlc(raw.dlc)
  const unlocked = Array.isArray(raw.unlockedDecorationIds)
    ? raw.unlockedDecorationIds.filter(
        (id): id is string => typeof id === 'string' && DECORATIONS.some((d) => d.id === id),
      )
    : allDecorationIdsForDlc(dlc)
  const resources = isRecord(raw.defaultResources) ? raw.defaultResources : {}
  const injectionCounts = isRecord(resources.injections) ? resources.injections : {}
  const cleanCounts = Object.fromEntries(
    INJECTIONS.map((injection) => [
      injection.id,
      clampNumber(injectionCounts[injection.id], DEFAULT_INJECTION_STOCK[injection.id], 0, 99),
    ]),
  ) as Record<InjectionId, number>
  const weightsRaw = isRecord(raw.costWeights) ? raw.costWeights : {}
  const weightsInjections = isRecord(weightsRaw.injections) ? weightsRaw.injections : {}
  const weights = {
    injections: Object.fromEntries(
      INJECTIONS.map((injection) => [
        injection.id,
        clampNumber(
          weightsInjections[injection.id],
          DEFAULT_COST_WEIGHTS.injections[injection.id],
          0,
          100,
        ),
      ]),
    ) as Record<InjectionId, number>,
    extraction: clampNumber(weightsRaw.extraction, DEFAULT_COST_WEIGHTS.extraction, 0, 100),
    insertion: clampNumber(weightsRaw.insertion, DEFAULT_COST_WEIGHTS.insertion, 0, 100),
    enhancementPerShard: clampNumber(
      weightsRaw.enhancementPerShard,
      DEFAULT_COST_WEIGHTS.enhancementPerShard,
      0,
      100,
    ),
    mistake: clampNumber(weightsRaw.mistake, DEFAULT_COST_WEIGHTS.mistake, 0, 100),
  }
  const display = isRecord(raw.display) ? raw.display : {}
  const progression = isRecord(raw.progression) ? raw.progression : {}
  const optimizer = isRecord(raw.optimizer) ? raw.optimizer : {}
  return {
    dlc,
    unlockedDecorationIds: unlocked.length > 0 ? unlocked : allDecorationIdsForDlc(dlc),
    defaultResources: {
      injections: cleanCounts,
      sinShards: clampNumber(resources.sinShards, defaults.defaultResources.sinShards, 0, 9999),
    },
    costWeights: weights,
    display: {
      showSignedValues:
        typeof display.showSignedValues === 'boolean'
          ? display.showSignedValues
          : defaults.display.showSignedValues,
      showZombieDecimals:
        typeof display.showZombieDecimals === 'boolean'
          ? display.showZombieDecimals
          : defaults.display.showZombieDecimals,
      reducedMotion:
        typeof display.reducedMotion === 'boolean'
          ? display.reducedMotion
          : defaults.display.reducedMotion,
      compactNumbers:
        typeof display.compactNumbers === 'boolean'
          ? display.compactNumbers
          : defaults.display.compactNumbers,
    },
    progression: {
      hasCultist:
        typeof progression.hasCultist === 'boolean'
          ? progression.hasCultist
          : defaults.progression.hasCultist,
      churchRating: clampNumber(
        progression.churchRating,
        defaults.progression.churchRating,
        0,
        100,
      ),
      moneyBonusPercent: clampNumber(
        progression.moneyBonusPercent,
        defaults.progression.moneyBonusPercent,
        -100,
        500,
      ),
      faithBonusPercent: clampNumber(
        progression.faithBonusPercent,
        defaults.progression.faithBonusPercent,
        -100,
        500,
      ),
    },
    optimizer: {
      maxActions: clampNumber(optimizer.maxActions, defaults.optimizer.maxActions, 1, 100),
      maxStates: clampNumber(optimizer.maxStates, defaults.optimizer.maxStates, 100, 500_000),
      timeLimitMs: clampNumber(optimizer.timeLimitMs, defaults.optimizer.timeLimitMs, 50, 20_000),
    },
  }
}

function sanitizeOrgan(raw: unknown): Organ | null {
  if (!isRecord(raw)) return null
  const family = raw.family
  if (
    typeof family !== 'string' ||
    !['skull', 'bone', 'flesh', 'skin', 'blood', 'fat', 'heart', 'brain', 'intestines'].includes(
      family,
    )
  ) {
    return null
  }
  return {
    id: stringValue(raw.id, `organ-${family}-${Math.random().toString(36).slice(2)}`),
    family: family as OrganFamily,
    red: clampNumber(raw.red, 0, -20, 20),
    white: clampNumber(raw.white, 0, -20, 20),
    dark: typeof raw.dark === 'boolean' ? raw.dark : false,
    ...(typeof raw.label === 'string' ? { label: raw.label } : {}),
  }
}

function sanitizePreparation(raw: unknown, fallback: PreparationState): PreparationState {
  if (!isRecord(raw) || !isRecord(raw.corpse)) return fallback
  try {
    const corpse = raw.corpse
    const partsRaw = isRecord(corpse.parts) ? corpse.parts : {}
    const parts: Partial<Record<OrganFamily, Organ>> = {}
    for (const [family, organ] of Object.entries(partsRaw)) {
      const clean = sanitizeOrgan(organ)
      if (clean && clean.family === family) parts[clean.family] = clean
    }
    const injections = Array.isArray(corpse.injections)
      ? corpse.injections.filter(
          (id): id is InjectionId => typeof id === 'string' && id in INJECTION_BY_ID,
        )
      : []
    const unresolved = isRecord(corpse.unresolved) ? corpse.unresolved : {}
    const resourcesRaw = isRecord(raw.resources) ? raw.resources : {}
    const stock = isRecord(resourcesRaw.injections) ? resourcesRaw.injections : {}
    const resources = {
      injections: Object.fromEntries(
        INJECTIONS.map((injection) => [
          injection.id,
          clampNumber(stock[injection.id], fallback.resources.injections[injection.id], 0, 99),
        ]),
      ) as Record<InjectionId, number>,
      sinShards: clampNumber(resourcesRaw.sinShards, fallback.resources.sinShards, 0, 9999),
    }
    return {
      corpse: {
        parts,
        unresolved: {
          red: clampNumber(unresolved.red, 0, -60, 60),
          white: clampNumber(unresolved.white, 0, -60, 60),
        },
        injections: [...new Set(injections)],
        surgicalMistakes: clampNumber(corpse.surgicalMistakes, 0, 0, 30),
        freshness: clampNumber(corpse.freshness, 100, 0, 100),
        preserved: Boolean(corpse.preserved),
        decayMultiplier: clampNumber(corpse.decayMultiplier, 1, 0, 10),
        greenSkullsOverride:
          corpse.greenSkullsOverride === null
            ? null
            : clampNumber(corpse.greenSkullsOverride, 0, 0, 30),
      },
      tray: Array.isArray(raw.tray)
        ? raw.tray.map(sanitizeOrgan).filter((organ): organ is Organ => organ !== null)
        : [],
      resources,
    }
  } catch {
    return fallback
  }
}

function sanitizeBaseline(raw: unknown, fallback: CalculatorBaseline): CalculatorBaseline {
  if (!isRecord(raw)) return fallback
  return {
    signedRed: clampNumber(raw.signedRed, fallback.signedRed, -60, 60),
    signedWhite: clampNumber(raw.signedWhite, fallback.signedWhite, -60, 60),
    freshness: clampNumber(raw.freshness, fallback.freshness, 0, 100),
    greenSkullsOverride:
      raw.greenSkullsOverride === null ? null : clampNumber(raw.greenSkullsOverride, 0, 0, 30),
    appliedInjections: Array.isArray(raw.appliedInjections)
      ? raw.appliedInjections.filter(
          (id): id is InjectionId => typeof id === 'string' && id in INJECTION_BY_ID,
        )
      : [],
    surgicalMistakes: clampNumber(raw.surgicalMistakes, 0, 0, 30),
    presentStandardFamilies: Array.isArray(raw.presentStandardFamilies)
      ? (raw.presentStandardFamilies.filter((family) =>
          STANDARD_FAMILIES.includes(family as OrganFamily),
        ) as OrganFamily[])
      : [...STANDARD_FAMILIES],
  }
}

function sanitizeCalculator(raw: unknown, settings: AppSettings): CalculatorSession {
  const fallback = createCalculatorSession(settings)
  if (!isRecord(raw)) return fallback
  const baseline = sanitizeBaseline(raw.baseline, fallback.baseline)
  const prep = sanitizePreparation(raw.prep, fallback.prep)
  const historyRaw = Array.isArray(raw.history) ? raw.history : [prep]
  const history = historyRaw.map((item) => sanitizePreparation(item, prep))
  if (history.length === 0) history.push(prep)
  const index = Math.min(
    Math.max(
      0,
      raw.historyIndex === undefined ? history.length - 1 : finiteNumber(raw.historyIndex, 0),
    ),
    history.length - 1,
  )
  return {
    baseline,
    prep: history[index] ?? prep,
    history,
    historyIndex: index,
    log: Array.isArray(raw.log)
      ? raw.log.filter(isRecord).map((entry) => ({
          action: (entry.action ?? {
            type: 'recordMistake',
          }) as CalculatorSession['log'][number]['action'],
          label: stringValue(entry.label, 'Action'),
          delta: stringValue(entry.delta, ''),
          relativeCost: clampNumber(entry.relativeCost, 0, 0, 1000),
          timestamp: stringValue(entry.timestamp, new Date().toISOString()),
        }))
      : [],
    decorations: isRecord(raw.decorations)
      ? {
          headstoneId: stringValue(raw.decorations.headstoneId, fallback.decorations.headstoneId),
          fenceId: stringValue(raw.decorations.fenceId, fallback.decorations.fenceId),
          headstoneCondition: clampNumber(raw.decorations.headstoneCondition, 100, 0, 100),
          fenceCondition: clampNumber(raw.decorations.fenceCondition, 100, 0, 100),
          priestessRing: Boolean(raw.decorations.priestessRing),
        }
      : fallback.decorations,
    useIntent:
      raw.useIntent === 'zombie' || raw.useIntent === 'cremation' ? raw.useIntent : 'burial',
    mode: raw.mode === 'advanced' ? 'advanced' : 'quick',
    presetId: typeof raw.presetId === 'string' ? raw.presetId : null,
    name: stringValue(raw.name, fallback.name),
    notes: stringValue(raw.notes, ''),
    ...(typeof raw.optimizerObjective === 'string' &&
    [
      'burial-current',
      'burial-max',
      'potential',
      'zombie',
      'target-grave',
      'target-white',
      'efficiency',
    ].includes(raw.optimizerObjective)
      ? {
          optimizerObjective: raw.optimizerObjective as CalculatorSession['optimizerObjective'],
        }
      : {}),
    ...(typeof raw.optimizerTarget === 'number' && Number.isFinite(raw.optimizerTarget)
      ? { optimizerTarget: clampNumber(raw.optimizerTarget, 12, -20, 60) }
      : {}),
  }
}

function sanitizeWorkshop(raw: unknown, settings: AppSettings): WorkshopSession {
  const fallback = createWorkshopSession(settings)
  if (!isRecord(raw)) return fallback
  const prep = sanitizePreparation(raw.prep, fallback.prep)
  const inventory = Array.isArray(raw.inventory)
    ? raw.inventory.map(sanitizeOrgan).filter((organ): organ is Organ => organ !== null)
    : []
  return {
    prep,
    inventory,
    history: [{ prep, inventory }],
    historyIndex: 0,
    selectedOrganId: typeof raw.selectedOrganId === 'string' ? raw.selectedOrganId : null,
    log: [],
    name: stringValue(raw.name, 'Organ assembly'),
  }
}

function sanitizeSavedCorpses(raw: unknown, settings: AppSettings): SavedCorpse[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((entry) => {
    const session = sanitizeCalculator(entry.session, settings)
    const summary = isRecord(entry.summary) ? entry.summary : {}
    return {
      id: stringValue(entry.id, `corpse-${Math.random().toString(36).slice(2)}`),
      name: stringValue(entry.name, 'Saved corpse'),
      notes: stringValue(entry.notes, ''),
      createdAt: stringValue(entry.createdAt, new Date().toISOString()),
      updatedAt: stringValue(entry.updatedAt, new Date().toISOString()),
      summary: {
        signedRed: clampNumber(summary.signedRed, 0, -60, 60),
        signedWhite: clampNumber(summary.signedWhite, 0, -60, 60),
        totalWhite: clampNumber(summary.totalWhite, 0, 0, 60),
        displayedRed: clampNumber(summary.displayedRed, 0, 0, 60),
        usableWhite: clampNumber(summary.usableWhite, 0, 0, 60),
        freshness: clampNumber(summary.freshness, 0, 0, 100),
        greenSkulls: clampNumber(summary.greenSkulls, 0, 0, 60),
      },
      session,
    }
  })
}

function sanitizeSavedGraves(raw: unknown): SavedGrave[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((entry) => {
    const corpse = isRecord(entry.corpse)
      ? {
          signedRed: clampNumber(entry.corpse.signedRed, 0, -60, 60),
          signedWhite: clampNumber(entry.corpse.signedWhite, 0, -60, 60),
          freshness: clampNumber(entry.corpse.freshness, 100, 0, 100),
          greenSkullsOverride:
            entry.corpse.greenSkullsOverride === null
              ? null
              : clampNumber(entry.corpse.greenSkullsOverride, 0, 0, 60),
        }
      : null
    const decorations = isRecord(entry.decorations) ? entry.decorations : {}
    const status =
      entry.status === 'dugEmpty' || entry.status === 'marked' ? entry.status : 'buried'
    return {
      id: stringValue(entry.id, `grave-${Math.random().toString(36).slice(2)}`),
      name: stringValue(entry.name, 'Grave'),
      notes: stringValue(entry.notes, ''),
      status,
      corpse,
      decorations: {
        headstoneId: stringValue(decorations.headstoneId, ''),
        fenceId: stringValue(decorations.fenceId, ''),
        headstoneCondition: clampNumber(decorations.headstoneCondition, 100, 0, 100),
        fenceCondition: clampNumber(decorations.fenceCondition, 100, 0, 100),
        priestessRing: Boolean(decorations.priestessRing),
      },
      createdAt: stringValue(entry.createdAt, new Date().toISOString()),
      updatedAt: stringValue(entry.updatedAt, new Date().toISOString()),
    }
  })
}

function sanitizeZombies(raw: unknown): ZombieCandidate[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((entry) => ({
    id: stringValue(entry.id, `zombie-${Math.random().toString(36).slice(2)}`),
    name: stringValue(entry.name, 'Zombie candidate'),
    notes: stringValue(entry.notes, ''),
    totalWhite: clampNumber(entry.totalWhite, 0, 0, 60),
    freshness: clampNumber(entry.freshness, 100, 0, 100),
    createdAt: stringValue(entry.createdAt, new Date().toISOString()),
  }))
}

function sanitizeNonGrave(raw: unknown): NonGraveEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((entry) => ({
    id: stringValue(entry.id, `entry-${Math.random().toString(36).slice(2)}`),
    name: stringValue(entry.name, 'Graveyard structure'),
    rating: clampNumber(entry.rating, 0, -50, 100),
    createdAt: stringValue(entry.createdAt, new Date().toISOString()),
  }))
}

export function sanitizeAppData(raw: unknown): AppData {
  const settings = sanitizeSettings(isRecord(raw) ? raw.settings : null)
  const fallback = createInitialData()
  if (!isRecord(raw)) {
    return { ...fallback, settings }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    calculator: sanitizeCalculator(raw.calculator, settings),
    workshop: sanitizeWorkshop(raw.workshop, settings),
    savedCorpses: sanitizeSavedCorpses(raw.savedCorpses, settings),
    savedGraves: sanitizeSavedGraves(raw.savedGraves),
    zombieCandidates: sanitizeZombies(raw.zombieCandidates),
    nonGraveEntries: sanitizeNonGrave(raw.nonGraveEntries),
    lastUpdated: stringValue(raw.lastUpdated, new Date().toISOString()),
  }
}

export interface LoadResult {
  data: AppData
  warning: string | null
}

export function loadAppData(): LoadResult {
  if (typeof localStorage === 'undefined') {
    return { data: createInitialData(), warning: null }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { data: createInitialData(), warning: null }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) {
      backupCorrupt(raw)
      return {
        data: createInitialData(),
        warning: 'Saved data was not an object. A backup was kept and defaults were loaded.',
      }
    }
    const version = finiteNumber(parsed.schemaVersion, 0)
    if (version > SCHEMA_VERSION) {
      return {
        data: sanitizeAppData(parsed),
        warning:
          'Saved data comes from a newer app version. It was loaded in compatibility mode; export a backup before making changes.',
      }
    }
    if (version < SCHEMA_VERSION) {
      const migrated = migrateData(parsed, version)
      return {
        data: sanitizeAppData(migrated),
        warning: `Saved data was migrated from schema ${version} to ${SCHEMA_VERSION}.`,
      }
    }
    return { data: sanitizeAppData(parsed), warning: null }
  } catch (error) {
    const raw = readStoredRaw()
    if (raw) backupCorrupt(raw)
    return {
      data: createInitialData(),
      warning: `Saved data could not be read. Defaults were loaded. ${String(error)}`,
    }
  }
}

function readStoredRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function migrateData(raw: Record<string, unknown>, fromVersion: number): Record<string, unknown> {
  if (fromVersion <= 0) {
    return {
      ...raw,
      schemaVersion: SCHEMA_VERSION,
      settings: raw.settings ?? {},
    }
  }
  return { ...raw, schemaVersion: SCHEMA_VERSION }
}

function backupCorrupt(raw: string): void {
  try {
    localStorage.setItem(`${BACKUP_KEY_PREFIX}${Date.now()}`, raw)
  } catch {
    return
  }
}

export function saveAppData(data: AppData): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...data, lastUpdated: new Date().toISOString() }),
    )
    return true
  } catch {
    return false
  }
}

export interface ImportResult {
  data: AppData | null
  error: string | null
}

export function importAppData(json: string): ImportResult {
  try {
    const parsed: unknown = JSON.parse(json)
    if (!isRecord(parsed)) {
      return { data: null, error: 'Import must be a JSON object.' }
    }
    const candidate = isRecord(parsed.data) ? parsed.data : parsed
    if (!isRecord(candidate)) {
      return { data: null, error: 'Import does not contain app data.' }
    }
    if (candidate.schemaVersion !== undefined) {
      const version = finiteNumber(candidate.schemaVersion, 0)
      if (version > SCHEMA_VERSION) {
        return {
          data: null,
          error: `This backup uses schema ${version}, but this app supports schema ${SCHEMA_VERSION}. Update the app before importing.`,
        }
      }
    }
    const sanitized = sanitizeAppData(candidate)
    if (
      !isRecord(candidate.settings) &&
      !isRecord(candidate.calculator) &&
      !Array.isArray(candidate.savedGraves)
    ) {
      return {
        data: null,
        error: 'The file does not look like a Graveyard Keeper Companion backup.',
      }
    }
    return { data: sanitized, error: null }
  } catch (error) {
    return { data: null, error: `Could not parse JSON: ${String(error)}` }
  }
}

export function exportAppData(data: AppData): string {
  return JSON.stringify(
    {
      app: 'graveyard-keeper-companion',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2,
  )
}

export function createShareToken(
  session: CalculatorSession,
  settings: Pick<AppSettings, 'dlc' | 'unlockedDecorationIds'>,
): string {
  const payload = {
    v: 1,
    baseline: session.baseline,
    prep: session.prep,
    history: session.history,
    historyIndex: session.historyIndex,
    log: session.log,
    decorations: session.decorations,
    useIntent: session.useIntent,
    mode: session.mode,
    name: session.name,
    optimizerObjective: session.optimizerObjective,
    optimizerTarget: session.optimizerTarget,
    dlc: settings.dlc,
    unlockedDecorationIds: settings.unlockedDecorationIds,
  }
  const json = JSON.stringify(payload)
  return `z.${compressToEncodedURIComponent(json).replace(/\+/g, '_')}`
}

export interface SharePayload {
  session: CalculatorSession
  dlc: Partial<Record<DlcId, boolean>> | null
  unlockedDecorationIds: string[] | null
}

export function decodeShareToken(token: string, settings: AppSettings): SharePayload | null {
  try {
    let json: string
    if (token.startsWith('z.')) {
      const compressed = token.slice(2).replace(/_/g, '+')
      json = decompressFromEncodedURIComponent(compressed)
      if (!json) return null
    } else {
      const normalized = token.replace(/-/g, '+').replace(/_/g, '/')
      const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=')
      json = decodeURIComponent(escape(atob(padded)))
    }
    const parsed: unknown = JSON.parse(json)
    if (!isRecord(parsed) || !isRecord(parsed.prep)) return null
    const baseline = sanitizeBaseline(parsed.baseline, {
      signedRed: 0,
      signedWhite: 0,
      freshness: 100,
      greenSkullsOverride: null,
      appliedInjections: [],
      surgicalMistakes: 0,
      presentStandardFamilies: [...STANDARD_FAMILIES],
    })
    const prep = sanitizePreparation(
      parsed.prep,
      createQuickPreparation({
        signedRed: baseline.signedRed,
        signedWhite: baseline.signedWhite,
        freshness: baseline.freshness,
        resources: settings.defaultResources,
      }),
    )
    const shared = sanitizeCalculator(
      {
        baseline,
        prep,
        history: parsed.history ?? [prep],
        historyIndex: parsed.historyIndex,
        log: parsed.log,
        decorations: parsed.decorations,
        useIntent: parsed.useIntent,
        mode: parsed.mode,
        name: parsed.name,
      },
      settings,
    )
    shared.name = stringValue(parsed.name, 'Shared preparation')
    return {
      session: shared,
      dlc: isRecord(parsed.dlc) ? sanitizeSharedDlc(parsed.dlc) : null,
      unlockedDecorationIds: Array.isArray(parsed.unlockedDecorationIds)
        ? parsed.unlockedDecorationIds.filter(
            (id): id is string => typeof id === 'string' && DECORATIONS.some((d) => d.id === id),
          )
        : null,
    }
  } catch {
    return null
  }
}

export function sanitizeSharedDlc(raw: unknown): Partial<Record<DlcId, boolean>> {
  if (!isRecord(raw)) return {}
  return {
    breakingDead: typeof raw.breakingDead === 'boolean' ? raw.breakingDead : undefined,
    strangerSins: typeof raw.strangerSins === 'boolean' ? raw.strangerSins : undefined,
    gameOfCrone: typeof raw.gameOfCrone === 'boolean' ? raw.gameOfCrone : undefined,
    betterSaveSoul: typeof raw.betterSaveSoul === 'boolean' ? raw.betterSaveSoul : undefined,
  }
}

export function ensureValidPreparation(
  prep: PreparationState,
  fallback: PreparationState,
): PreparationState {
  return clonePreparation(prep ?? fallback)
}
