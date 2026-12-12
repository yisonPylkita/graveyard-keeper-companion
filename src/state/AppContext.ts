import { createContext } from 'react'
import type {
  AppData,
  AppSettings,
  CalculatorBaseline,
  CalculatorSession,
  SavedCorpse,
  SavedGrave,
  ZombieCandidate,
} from './types'
import type { PreparationAction } from '../domain/actions'
import type { OptimizationObjective, OptimizationPlan } from '../domain/optimization'
import type { DecorationConfiguration, Organ, OrganFamily, UseIntent } from '../domain/types'
import type { CalculatorPreset } from './presets'

export interface MutationResult {
  ok: boolean
  error: string | null
}

export interface AppContextValue {
  data: AppData
  storageWarning: string | null
  saveStatus: 'saved' | 'saving' | 'error'
  dismissStorageWarning: () => void
  updateSettings: (patch: Partial<AppSettings>) => void
  setDlc: (id: keyof AppSettings['dlc'], enabled: boolean) => void
  toggleDecorationUnlock: (decorationId: string) => void
  setAllDecorationsUnlocked: (enabled: boolean) => void
  updateDefaultResources: (resources: AppSettings['defaultResources']) => void
  applyDefaultResources: () => void
  updateCostWeights: (weights: AppSettings['costWeights']) => void
  updateDisplay: (patch: Partial<AppSettings['display']>) => void
  updateProgression: (patch: Partial<AppSettings['progression']>) => void
  updateOptimizer: (patch: Partial<AppSettings['optimizer']>) => void
  loadPreset: (preset: CalculatorPreset) => void
  reinitializeCalculator: (baseline: CalculatorBaseline) => void
  setCalculatorDecorations: (decorations: DecorationConfiguration) => void
  setCalculatorIntent: (intent: UseIntent) => void
  setCalculatorName: (name: string) => void
  setCalculatorNotes: (notes: string) => void
  setCalculatorOptimizerPreferences: (objective: OptimizationObjective, target: number) => void
  calculatorApply: (action: PreparationAction) => MutationResult
  calculatorUndo: () => void
  calculatorRedo: () => void
  calculatorJump: (index: number) => void
  calculatorReset: () => void
  calculatorResetStock: () => void
  calculatorApplyPlan: (plan: OptimizationPlan) => MutationResult
  saveCorpse: (name: string, notes: string) => SavedCorpse | null
  loadCorpse: (id: string) => void
  renameCorpse: (id: string, name: string, notes?: string) => void
  duplicateCorpse: (id: string) => void
  deleteCorpse: (id: string) => void
  saveGraveFromCalculator: (name: string, notes: string) => SavedGrave | null
  upsertGrave: (grave: SavedGrave) => void
  duplicateGrave: (id: string) => void
  deleteGrave: (id: string) => void
  addZombieCandidate: (candidate: Omit<ZombieCandidate, 'id' | 'createdAt'>) => void
  addCurrentAsZombie: (name: string, notes: string) => void
  deleteZombieCandidate: (id: string) => void
  addNonGraveEntry: (name: string, rating: number) => void
  deleteNonGraveEntry: (id: string) => void
  workshopAddOrgan: (input: {
    family: OrganFamily
    red: number
    white: number
    dark: boolean
  }) => void
  workshopDeleteOrgan: (organId: string) => void
  workshopMoveToTray: (organId: string) => void
  workshopStoreTrayOrgan: (organId: string) => void
  workshopInsertOrgan: (organId: string) => MutationResult
  workshopExtractOrgan: (family: OrganFamily) => MutationResult
  workshopEnhance: (organId: string, colour: 'red' | 'white', target: number) => MutationResult
  workshopUndo: () => void
  workshopRedo: () => void
  workshopSelect: (organId: string | null) => void
  workshopLoadCalculator: () => void
  workshopLoadPreset: (preset: CalculatorPreset) => void
  workshopClear: () => void
  workshopStoreAsInventory: (organs: Organ[]) => void
  workshopSetFreshness: (freshness: number) => void
  workshopBuildFromOrganIds: (organIds: string[]) => void
  exportData: () => string
  importData: (json: string) => MutationResult
  resetAll: () => void
  loadSharedSession: (session: CalculatorSession) => void
  setCalculatorSession: (session: CalculatorSession) => void
}

export const AppContext = createContext<AppContextValue | null>(null)
