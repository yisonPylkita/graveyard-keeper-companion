import {
  optimizePreparation,
  type OptimizationConstraints,
  type OptimizationResult,
} from '../domain/optimization'
import type { PreparationState } from '../domain/types'

interface OptimizerRequest {
  id: number
  state: PreparationState
  constraints: OptimizationConstraints
}

type OptimizerResponse =
  | { id: number; type: 'progress'; states: number }
  | { id: number; type: 'result'; result: OptimizationResult }
  | { id: number; type: 'error'; error: string }

interface WorkerScope {
  onmessage: ((event: MessageEvent<OptimizerRequest>) => void) | null
  postMessage: (message: OptimizerResponse) => void
}

const scope = globalThis as unknown as WorkerScope

scope.onmessage = (event) => {
  const { id, state, constraints } = event.data
  try {
    const result = optimizePreparation(state, constraints, {
      includeAlternatives: true,
      onProgress: (states) => scope.postMessage({ id, type: 'progress', states }),
    })
    scope.postMessage({ id, type: 'result', result })
  } catch (error) {
    scope.postMessage({
      id,
      type: 'error',
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
