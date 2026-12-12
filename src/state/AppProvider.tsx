import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AppContext, type AppContextValue, type MutationResult } from './AppContext'
import {
  createInitialData,
  exportAppData,
  importAppData,
  loadAppData,
  saveAppData,
  STORAGE_KEY,
} from '../storage/storage'
import type {
  AppData,
  AppSettings,
  CalculatorBaseline,
  CalculatorSession,
  SavedCorpse,
  SavedGrave,
  ZombieCandidate,
} from './types'
import {
  addWorkshopOrgan,
  applyCalculatorAction,
  applyPlanToCalculator,
  calculateSessionSummary,
  clearWorkshopAssembly,
  createSessionFromPreset,
  deleteWorkshopOrgan,
  enhanceWorkshopOrgan,
  extractWorkshopOrgan,
  insertWorkshopOrgan,
  loadCalculatorIntoWorkshop,
  loadPresetIntoWorkshop,
  buildWorkshopFromInventory,
  moveInventoryOrganToTray,
  moveTrayOrganToInventory,
  redoCalculator,
  redoWorkshop,
  reinitializeCalculator,
  resetCalculatorSimulation,
  setWorkshopFreshness,
  undoCalculator,
  undoWorkshop,
} from './sessions'
import { DECORATIONS } from '../data/decorations'
import { makeId } from '../domain/utils'
import type { DecorationConfiguration, DlcId, Organ, OrganFamily, UseIntent } from '../domain/types'
import { calculateCorpseMetrics, clonePreparation, cloneResources } from '../domain/corpse'
import type { CalculatorPreset } from './presets'
import { allDecorationIdsForDlc } from '../domain/graveyard'

function now(): string {
  return new Date().toISOString()
}

function dlcDecorationIds(id: DlcId): string[] {
  const catalogKey =
    id === 'gameOfCrone' ? 'gameOfCrone' : id === 'betterSaveSoul' ? 'betterSaveSoul' : null
  if (!catalogKey) return []
  return DECORATIONS.filter((decoration) => decoration.dlc === catalogKey).map(
    (decoration) => decoration.id,
  )
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadAppData)
  const [data, setData] = useState<AppData>(initial.data)
  const [storageWarning, setStorageWarning] = useState<string | null>(initial.warning)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved')

  const touch = (next: AppData): AppData => ({ ...next, lastUpdated: now() })
  const update = (updater: (previous: AppData) => AppData) => {
    setData((previous) => touch(updater(previous)))
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const ok = saveAppData(data)
      setSaveStatus(ok ? 'saved' : 'error')
    }, 300)
    return () => window.clearTimeout(timer)
  }, [data])

  const updateSettings = (patch: Partial<AppSettings>) => {
    update((previous) => ({
      ...previous,
      settings: { ...previous.settings, ...patch },
    }))
  }

  const setDlc = (id: keyof AppSettings['dlc'], enabled: boolean) => {
    update((previous) => {
      const dlc = { ...previous.settings.dlc, [id]: enabled }
      const additions = enabled ? dlcDecorationIds(id) : []
      const unlocked = [...new Set([...previous.settings.unlockedDecorationIds, ...additions])]
      return {
        ...previous,
        settings: {
          ...previous.settings,
          dlc,
          unlockedDecorationIds: unlocked,
        },
      }
    })
  }

  const toggleDecorationUnlock = (decorationId: string) => {
    update((previous) => {
      const exists = previous.settings.unlockedDecorationIds.includes(decorationId)
      return {
        ...previous,
        settings: {
          ...previous.settings,
          unlockedDecorationIds: exists
            ? previous.settings.unlockedDecorationIds.filter((id) => id !== decorationId)
            : [...previous.settings.unlockedDecorationIds, decorationId],
        },
      }
    })
  }

  const setAllDecorationsUnlocked = (enabled: boolean) => {
    update((previous) => {
      const available = allDecorationIdsForDlc(previous.settings.dlc)
      return {
        ...previous,
        settings: {
          ...previous.settings,
          unlockedDecorationIds: enabled
            ? [...new Set([...previous.settings.unlockedDecorationIds, ...available])]
            : previous.settings.unlockedDecorationIds.filter((id) => !available.includes(id)),
        },
      }
    })
  }

  const updateDefaultResources = (resources: AppSettings['defaultResources']) => {
    update((previous) => ({
      ...previous,
      settings: { ...previous.settings, defaultResources: resources },
    }))
  }

  const withResources = (
    prep: AppData['calculator']['prep'],
    resources: AppSettings['defaultResources'],
  ) => {
    const next = clonePreparation(prep)
    next.resources = cloneResources(resources)
    return next
  }

  const applyDefaultResources = () => {
    update((previous) => {
      const resources = previous.settings.defaultResources
      return {
        ...previous,
        calculator: {
          ...previous.calculator,
          prep: withResources(previous.calculator.prep, resources),
          history: previous.calculator.history.map((snapshot) =>
            withResources(snapshot, resources),
          ),
        },
        workshop: {
          ...previous.workshop,
          prep: withResources(previous.workshop.prep, resources),
          history: previous.workshop.history.map((entry) => ({
            ...entry,
            prep: withResources(entry.prep, resources),
          })),
        },
      }
    })
  }

  const updateCostWeights = (weights: AppSettings['costWeights']) => {
    update((previous) => ({
      ...previous,
      settings: { ...previous.settings, costWeights: weights },
    }))
  }

  const updateDisplay = (patch: Partial<AppSettings['display']>) => {
    update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        display: { ...previous.settings.display, ...patch },
      },
    }))
  }

  const updateProgression = (patch: Partial<AppSettings['progression']>) => {
    update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        progression: { ...previous.settings.progression, ...patch },
      },
    }))
  }

  const updateOptimizer = (patch: Partial<AppSettings['optimizer']>) => {
    update((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        optimizer: { ...previous.settings.optimizer, ...patch },
      },
    }))
  }

  const loadPreset = (preset: CalculatorPreset) => {
    update((previous) => {
      const required = preset.dlc ?? {}
      const dlc = { ...previous.settings.dlc, ...required }
      const additions = Object.entries(required)
        .filter(([, enabled]) => enabled)
        .flatMap(([id]) => dlcDecorationIds(id as DlcId))
      const unlocked = [...new Set([...previous.settings.unlockedDecorationIds, ...additions])]
      const settings = { ...previous.settings, dlc, unlockedDecorationIds: unlocked }
      const session = createSessionFromPreset(preset, settings)
      return { ...previous, settings, calculator: session }
    })
  }

  const reinitialize = (baseline: CalculatorBaseline) => {
    update((previous) => ({
      ...previous,
      calculator: reinitializeCalculator(previous.calculator, baseline),
    }))
  }

  const setCalculatorDecorations = (decorations: DecorationConfiguration) => {
    update((previous) => ({
      ...previous,
      calculator: { ...previous.calculator, decorations },
    }))
  }

  const setCalculatorIntent = (intent: UseIntent) => {
    update((previous) => ({
      ...previous,
      calculator: { ...previous.calculator, useIntent: intent },
    }))
  }

  const setCalculatorName = (name: string) => {
    update((previous) => ({
      ...previous,
      calculator: { ...previous.calculator, name },
    }))
  }

  const setCalculatorNotes = (notes: string) => {
    update((previous) => ({
      ...previous,
      calculator: { ...previous.calculator, notes },
    }))
  }

  const setCalculatorOptimizerPreferences = (
    objective: Parameters<AppContextValue['setCalculatorOptimizerPreferences']>[0],
    target: number,
  ) => {
    update((previous) => ({
      ...previous,
      calculator: {
        ...previous.calculator,
        optimizerObjective: objective,
        optimizerTarget: target,
      },
    }))
  }

  const calculatorApply = (
    action: Parameters<AppContextValue['calculatorApply']>[0],
  ): MutationResult => {
    const result = applyCalculatorAction(data.calculator, action, data.settings)
    if (result.error) return { ok: false, error: result.error }
    setData((previous) => touch({ ...previous, calculator: result.session }))
    return { ok: true, error: null }
  }

  const calculatorUndo = () => {
    update((previous) => ({
      ...previous,
      calculator: undoCalculator(previous.calculator),
    }))
  }

  const calculatorRedo = () => {
    update((previous) => ({
      ...previous,
      calculator: redoCalculator(previous.calculator),
    }))
  }

  const calculatorJump = (index: number) => {
    update((previous) => {
      const bounded = Math.min(Math.max(0, index), previous.calculator.history.length - 1)
      const prep = previous.calculator.history[bounded] ?? previous.calculator.prep
      return {
        ...previous,
        calculator: { ...previous.calculator, historyIndex: bounded, prep },
      }
    })
  }

  const calculatorReset = () => {
    update((previous) => ({
      ...previous,
      calculator: resetCalculatorSimulation(previous.calculator),
    }))
  }

  const calculatorResetStock = () => {
    update((previous) => {
      const resources = previous.settings.defaultResources
      return {
        ...previous,
        calculator: {
          ...previous.calculator,
          prep: withResources(previous.calculator.prep, resources),
          history: previous.calculator.history.map((snapshot) =>
            withResources(snapshot, resources),
          ),
        },
      }
    })
  }

  const calculatorApplyPlan = (
    plan: Parameters<AppContextValue['calculatorApplyPlan']>[0],
  ): MutationResult => {
    const result = applyPlanToCalculator(data.calculator, plan, data.settings)
    if (result.error) return { ok: false, error: result.error }
    setData((previous) => touch({ ...previous, calculator: result.session }))
    return { ok: true, error: null }
  }

  const saveCorpse = (name: string, notes: string): SavedCorpse | null => {
    const trimmed = name.trim()
    if (!trimmed) return null
    const session = structuredClone(data.calculator)
    const timestamp = now()
    const saved: SavedCorpse = {
      id: makeId('corpse'),
      name: trimmed,
      notes,
      createdAt: timestamp,
      updatedAt: timestamp,
      summary: calculateSessionSummary(session),
      session,
    }
    update((previous) => ({
      ...previous,
      savedCorpses: [saved, ...previous.savedCorpses],
    }))
    return saved
  }

  const loadCorpse = (id: string) => {
    const saved = data.savedCorpses.find((corpse) => corpse.id === id)
    if (!saved) return
    update((previous) => ({
      ...previous,
      calculator: structuredClone(saved.session),
    }))
  }

  const renameCorpse = (id: string, name: string, notes?: string) => {
    update((previous) => ({
      ...previous,
      savedCorpses: previous.savedCorpses.map((corpse) =>
        corpse.id === id
          ? {
              ...corpse,
              name: name.trim() || corpse.name,
              notes: notes ?? corpse.notes,
              updatedAt: now(),
            }
          : corpse,
      ),
    }))
  }

  const duplicateCorpse = (id: string) => {
    update((previous) => {
      const source = previous.savedCorpses.find((corpse) => corpse.id === id)
      if (!source) return previous
      const timestamp = now()
      return {
        ...previous,
        savedCorpses: [
          {
            ...structuredClone(source),
            id: makeId('corpse'),
            name: `${source.name} copy`,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
          ...previous.savedCorpses,
        ],
      }
    })
  }

  const deleteCorpse = (id: string) => {
    update((previous) => ({
      ...previous,
      savedCorpses: previous.savedCorpses.filter((corpse) => corpse.id !== id),
    }))
  }

  const saveGraveFromCalculator = (name: string, notes: string): SavedGrave | null => {
    const trimmed = name.trim()
    if (!trimmed) return null
    const metrics = calculateCorpseMetrics(data.calculator.prep.corpse)
    const timestamp = now()
    const grave: SavedGrave = {
      id: makeId('grave'),
      name: trimmed,
      notes,
      status: 'buried',
      corpse: {
        signedRed: metrics.signedRed,
        signedWhite: metrics.signedWhite,
        freshness: metrics.freshness.freshness,
        greenSkullsOverride: data.calculator.prep.corpse.greenSkullsOverride,
      },
      decorations: { ...data.calculator.decorations },
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    update((previous) => ({ ...previous, savedGraves: [grave, ...previous.savedGraves] }))
    return grave
  }

  const upsertGrave = (grave: SavedGrave) => {
    update((previous) => {
      const exists = previous.savedGraves.some((entry) => entry.id === grave.id)
      return {
        ...previous,
        savedGraves: exists
          ? previous.savedGraves.map((entry) =>
              entry.id === grave.id ? { ...grave, updatedAt: now() } : entry,
            )
          : [{ ...grave, updatedAt: now() }, ...previous.savedGraves],
      }
    })
  }

  const duplicateGrave = (id: string) => {
    update((previous) => {
      const source = previous.savedGraves.find((grave) => grave.id === id)
      if (!source) return previous
      const timestamp = now()
      return {
        ...previous,
        savedGraves: [
          {
            ...structuredClone(source),
            id: makeId('grave'),
            name: `${source.name} copy`,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
          ...previous.savedGraves,
        ],
      }
    })
  }

  const deleteGrave = (id: string) => {
    update((previous) => ({
      ...previous,
      savedGraves: previous.savedGraves.filter((grave) => grave.id !== id),
    }))
  }

  const addZombieCandidate = (candidate: Omit<ZombieCandidate, 'id' | 'createdAt'>) => {
    update((previous) => ({
      ...previous,
      zombieCandidates: [
        {
          ...candidate,
          id: makeId('zombie'),
          createdAt: now(),
        },
        ...previous.zombieCandidates,
      ],
    }))
  }

  const addCurrentAsZombie = (name: string, notes: string) => {
    const metrics = calculateCorpseMetrics(data.calculator.prep.corpse)
    addZombieCandidate({
      name: name.trim() || data.calculator.name,
      notes,
      totalWhite: metrics.totalWhite,
      freshness: metrics.freshness.freshness,
    })
  }

  const deleteZombieCandidate = (id: string) => {
    update((previous) => ({
      ...previous,
      zombieCandidates: previous.zombieCandidates.filter((candidate) => candidate.id !== id),
    }))
  }

  const addNonGraveEntry = (name: string, rating: number) => {
    if (!name.trim()) return
    update((previous) => ({
      ...previous,
      nonGraveEntries: [
        { id: makeId('struct'), name: name.trim(), rating, createdAt: now() },
        ...previous.nonGraveEntries,
      ],
    }))
  }

  const deleteNonGraveEntry = (id: string) => {
    update((previous) => ({
      ...previous,
      nonGraveEntries: previous.nonGraveEntries.filter((entry) => entry.id !== id),
    }))
  }

  const workshopAdd = (input: {
    family: OrganFamily
    red: number
    white: number
    dark: boolean
  }) => {
    update((previous) => ({
      ...previous,
      workshop: addWorkshopOrgan(previous.workshop, input),
    }))
  }

  const workshopDelete = (organId: string) => {
    update((previous) => ({
      ...previous,
      workshop: deleteWorkshopOrgan(previous.workshop, organId),
    }))
  }

  const workshopMoveToTray = (organId: string) => {
    update((previous) => ({
      ...previous,
      workshop: moveInventoryOrganToTray(previous.workshop, organId),
    }))
  }

  const workshopStoreTrayOrgan = (organId: string) => {
    update((previous) => ({
      ...previous,
      workshop: moveTrayOrganToInventory(previous.workshop, organId),
    }))
  }

  const workshopInsertOrgan = (organId: string): MutationResult => {
    const result = insertWorkshopOrgan(data.workshop, organId, data.settings)
    if (result.error) return { ok: false, error: result.error }
    setData((previous) => touch({ ...previous, workshop: result.workshop }))
    return { ok: true, error: null }
  }

  const workshopExtractOrgan = (family: OrganFamily): MutationResult => {
    const result = extractWorkshopOrgan(data.workshop, family, data.settings)
    if (result.error) return { ok: false, error: result.error }
    setData((previous) => touch({ ...previous, workshop: result.workshop }))
    return { ok: true, error: null }
  }

  const workshopEnhance = (
    organId: string,
    colour: 'red' | 'white',
    target: number,
  ): MutationResult => {
    const result = enhanceWorkshopOrgan(data.workshop, organId, colour, target, data.settings)
    if (result.error) return { ok: false, error: result.error }
    setData((previous) => touch({ ...previous, workshop: result.workshop }))
    return { ok: true, error: null }
  }

  const workshopUndoAction = () => {
    update((previous) => ({ ...previous, workshop: undoWorkshop(previous.workshop) }))
  }

  const workshopRedoAction = () => {
    update((previous) => ({ ...previous, workshop: redoWorkshop(previous.workshop) }))
  }

  const workshopSelect = (organId: string | null) => {
    update((previous) => ({
      ...previous,
      workshop: { ...previous.workshop, selectedOrganId: organId },
    }))
  }

  const workshopLoadCalculator = () => {
    update((previous) => ({
      ...previous,
      workshop: loadCalculatorIntoWorkshop(previous.workshop, previous.calculator),
    }))
  }

  const workshopLoadPreset = (preset: CalculatorPreset) => {
    update((previous) => ({
      ...previous,
      workshop: loadPresetIntoWorkshop(previous.workshop, preset),
    }))
  }

  const workshopClear = () => {
    update((previous) => ({
      ...previous,
      workshop: clearWorkshopAssembly(previous.workshop, previous.settings),
    }))
  }

  const workshopStoreAsInventory = (organs: Organ[]) => {
    update((previous) => ({
      ...previous,
      workshop: {
        ...previous.workshop,
        inventory: [...previous.workshop.inventory, ...organs],
      },
    }))
  }

  const workshopSetFreshness = (freshness: number) => {
    update((previous) => ({
      ...previous,
      workshop: setWorkshopFreshness(previous.workshop, freshness),
    }))
  }

  const workshopBuildFromOrganIds = (organIds: string[]) => {
    update((previous) => ({
      ...previous,
      workshop: buildWorkshopFromInventory(previous.workshop, organIds),
    }))
  }

  const exportDataAction = () => exportAppData(data)

  const importDataAction = (json: string): MutationResult => {
    const result = importAppData(json)
    if (result.error || !result.data) {
      return { ok: false, error: result.error ?? 'Import failed.' }
    }
    setData(touch(result.data))
    saveAppData(result.data)
    setStorageWarning(null)
    return { ok: true, error: null }
  }

  const resetAll = () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      setStorageWarning('Browser storage could not be cleared; in-memory state was reset.')
    }
    setData(createInitialData())
    setStorageWarning(null)
  }

  const loadSharedSession = (session: CalculatorSession) => {
    update((previous) => ({ ...previous, calculator: structuredClone(session) }))
  }

  const setCalculatorSession = (session: CalculatorSession) => {
    update((previous) => ({ ...previous, calculator: structuredClone(session) }))
  }

  const value: AppContextValue = {
    data,
    storageWarning,
    saveStatus,
    dismissStorageWarning: () => setStorageWarning(null),
    updateSettings,
    setDlc,
    toggleDecorationUnlock,
    setAllDecorationsUnlocked,
    updateDefaultResources,
    applyDefaultResources,
    updateCostWeights,
    updateDisplay,
    updateProgression,
    updateOptimizer,
    loadPreset,
    reinitializeCalculator: reinitialize,
    setCalculatorDecorations,
    setCalculatorIntent,
    setCalculatorName,
    setCalculatorNotes,
    setCalculatorOptimizerPreferences,
    calculatorApply,
    calculatorUndo,
    calculatorRedo,
    calculatorJump,
    calculatorReset,
    calculatorResetStock,
    calculatorApplyPlan,
    saveCorpse,
    loadCorpse,
    renameCorpse,
    duplicateCorpse,
    deleteCorpse,
    saveGraveFromCalculator,
    upsertGrave,
    duplicateGrave,
    deleteGrave,
    addZombieCandidate,
    addCurrentAsZombie,
    deleteZombieCandidate,
    addNonGraveEntry,
    deleteNonGraveEntry,
    workshopAddOrgan: workshopAdd,
    workshopDeleteOrgan: workshopDelete,
    workshopMoveToTray,
    workshopStoreTrayOrgan,
    workshopInsertOrgan,
    workshopExtractOrgan,
    workshopEnhance,
    workshopUndo: workshopUndoAction,
    workshopRedo: workshopRedoAction,
    workshopSelect,
    workshopLoadCalculator,
    workshopLoadPreset,
    workshopClear,
    workshopStoreAsInventory,
    workshopSetFreshness,
    workshopBuildFromOrganIds,
    exportData: exportDataAction,
    importData: importDataAction,
    resetAll,
    loadSharedSession,
    setCalculatorSession,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
