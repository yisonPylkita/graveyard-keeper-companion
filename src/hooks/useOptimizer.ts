import { useCallback, useEffect, useRef, useState } from 'react'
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

interface OptimizerState {
  running: boolean
  statesExplored: number
  result: OptimizationResult | null
  error: string | null
}

export function useOptimizer() {
  const [state, setState] = useState<OptimizerState>({
    running: false,
    statesExplored: 0,
    result: null,
    error: null,
  })
  const workerRef = useRef<Worker | null>(null)
  const requestId = useRef(0)
  const pendingResolve = useRef<((result: OptimizationResult) => void) | null>(null)
  const pendingReject = useRef<((error: Error) => void) | null>(null)

  const terminate = useCallback(() => {
    workerRef.current?.terminate()
    workerRef.current = null
  }, [])

  useEffect(() => terminate, [terminate])

  const run = useCallback(
    async (
      preparation: PreparationState,
      constraints: OptimizationConstraints,
    ): Promise<OptimizationResult> => {
      terminate()
      const id = requestId.current + 1
      requestId.current = id
      setState({ running: true, statesExplored: 0, result: null, error: null })

      if (typeof Worker === 'undefined') {
        return new Promise<OptimizationResult>((resolve, reject) => {
          window.setTimeout(() => {
            try {
              const result = optimizePreparation(preparation, constraints, {
                includeAlternatives: true,
              })
              setState({
                running: false,
                statesExplored: result.statesExplored,
                result,
                error: null,
              })
              resolve(result)
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error)
              setState({ running: false, statesExplored: 0, result: null, error: message })
              reject(new Error(message))
            }
          }, 20)
        })
      }

      return new Promise<OptimizationResult>((resolve, reject) => {
        let worker: Worker
        try {
          worker = new Worker(new URL('../workers/optimizer.worker.ts', import.meta.url), {
            type: 'module',
          })
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Could not start the optimization worker.'
          setState({ running: false, statesExplored: 0, result: null, error: message })
          reject(new Error(message))
          return
        }
        workerRef.current = worker
        pendingResolve.current = resolve
        pendingReject.current = reject
        worker.onmessage = (event: MessageEvent<OptimizerResponse>) => {
          const message = event.data
          if (message.id !== id) return
          if (message.type === 'progress') {
            setState((previous) => ({
              ...previous,
              statesExplored: message.states,
            }))
            return
          }
          terminate()
          pendingResolve.current = null
          pendingReject.current = null
          if (message.type === 'error') {
            setState({
              running: false,
              statesExplored: 0,
              result: null,
              error: message.error,
            })
            reject(new Error(message.error))
            return
          }
          setState({
            running: false,
            statesExplored: message.result.statesExplored,
            result: message.result,
            error: null,
          })
          resolve(message.result)
        }
        worker.onerror = (event) => {
          terminate()
          const message = event.message || 'Optimization worker failed.'
          setState({ running: false, statesExplored: 0, result: null, error: message })
          pendingResolve.current = null
          pendingReject.current = null
          reject(new Error(message))
        }
        const request: OptimizerRequest = { id, state: preparation, constraints }
        worker.postMessage(request)
      })
    },
    [terminate],
  )

  const cancel = useCallback(() => {
    if (workerRef.current) {
      terminate()
      pendingReject.current?.(new Error('Optimization cancelled.'))
      pendingResolve.current = null
      pendingReject.current = null
      setState((previous) => ({
        ...previous,
        running: false,
        error: 'Optimization cancelled.',
      }))
      return
    }
    pendingReject.current?.(new Error('Optimization cancelled.'))
    pendingResolve.current = null
    pendingReject.current = null
    setState((previous) => ({ ...previous, running: false, error: 'Optimization cancelled.' }))
  }, [terminate])

  const clear = useCallback(() => {
    setState({ running: false, statesExplored: 0, result: null, error: null })
  }, [])

  return { ...state, run, cancel, clear }
}
