import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react'
import { Check, Copy, Info, Minus, Plus, RotateCcw, Settings, X } from 'lucide-react'
import { DLC_DECORATION_MAXIMA } from '../data/decorations'
import { INJECTIONS } from '../data/parts'
import type { InjectionId } from '../domain/types'
import {
  applyAction,
  describeAction,
  describeActionDelta,
  validateAction,
  type PreparationAction,
  DEFAULT_COST_WEIGHTS,
} from '../domain/actions'
import { calculateZombieMetrics } from '../domain/zombies'
import { calculateCorpseMetrics, clonePreparation, createQuickPreparation } from '../domain/corpse'
import { optimizePreparation, type OptimizationResult } from '../domain/optimization'
import { clamp, roundHalfEven } from '../domain/utils'
import { SkullIcon } from '../components/SkullIcon'

type Capacity = 12 | 16 | 26

interface CorpseInput {
  red: number
  white: number
  freshness: number
}

interface SimpleSettings {
  capacity: Capacity
  injectionsEnabled: boolean
  available: Record<InjectionId, boolean>
  useEnhancements: boolean
  sinShards: number
}

interface StoredSimpleState {
  version: 1
  input: CorpseInput
  settings: SimpleSettings
}

const STORAGE_KEY = 'gkc:simple-v1'

const DEFAULT_INPUT: CorpseInput = {
  red: 4,
  white: 5,
  freshness: 100,
}

const DEFAULT_SETTINGS: SimpleSettings = {
  capacity: 12,
  injectionsEnabled: false,
  available: Object.fromEntries(INJECTIONS.map((injection) => [injection.id, true])) as Record<
    InjectionId,
    boolean
  >,
  useEnhancements: false,
  sinShards: 0,
}

const CAPACITY_OPTIONS = DLC_DECORATION_MAXIMA.map((tier) => ({
  value: tier.total,
  label:
    tier.id === 'base'
      ? 'Base game — 12 decoration points'
      : tier.id === 'gameOfCrone'
        ? 'Game of Crone — 16 decoration points'
        : 'Better Save Soul — 26 decoration points',
}))

function sanitizeInput(value: unknown): CorpseInput {
  if (!value || typeof value !== 'object') return { ...DEFAULT_INPUT }
  const raw = value as Partial<CorpseInput>
  return {
    red: clamp(Number(raw.red) || 0, 0, 40),
    white: clamp(Number(raw.white) || 0, 0, 40),
    freshness: clamp(Number(raw.freshness) || 0, 0, 100),
  }
}

function sanitizeSettings(value: unknown): SimpleSettings {
  if (!value || typeof value !== 'object') return structuredClone(DEFAULT_SETTINGS)
  const raw = value as Partial<SimpleSettings> & {
    available?: Partial<Record<InjectionId, boolean>>
  }
  const capacity = raw.capacity === 16 || raw.capacity === 26 ? raw.capacity : 12
  return {
    capacity,
    injectionsEnabled: raw.injectionsEnabled === true,
    available: Object.fromEntries(
      INJECTIONS.map((injection) => [
        injection.id,
        raw.available?.[injection.id] === undefined ? true : Boolean(raw.available[injection.id]),
      ]),
    ) as Record<InjectionId, boolean>,
    useEnhancements: Boolean(raw.useEnhancements),
    sinShards: clamp(Number(raw.sinShards) || 0, 0, 9999),
  }
}

function loadStoredState(): { input: CorpseInput; settings: SimpleSettings } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { input: { ...DEFAULT_INPUT }, settings: structuredClone(DEFAULT_SETTINGS) }
    const parsed = JSON.parse(raw) as Partial<StoredSimpleState>
    return {
      input: sanitizeInput(parsed.input),
      settings: sanitizeSettings(parsed.settings),
    }
  } catch {
    return { input: { ...DEFAULT_INPUT }, settings: structuredClone(DEFAULT_SETTINGS) }
  }
}

interface PlanComputation {
  result: OptimizationResult | null
  prep: ReturnType<typeof createQuickPreparation>
  error: string | null
}

function computePlan(input: CorpseInput, settings: SimpleSettings): PlanComputation {
  const stock = Object.fromEntries(
    INJECTIONS.map((injection) => [
      injection.id,
      settings.injectionsEnabled && settings.available[injection.id] ? 5 : 0,
    ]),
  ) as Record<InjectionId, number>
  const prep = createQuickPreparation({
    signedRed: input.red,
    signedWhite: input.white,
    freshness: input.freshness,
    resources: {
      injections: stock,
      sinShards: settings.useEnhancements ? settings.sinShards : 0,
    },
  })
  try {
    const result = optimizePreparation(
      prep,
      {
        objective: 'burial-max',
        target: 0,
        decorationConfig: {
          headstoneId: '',
          fenceId: '',
          headstoneCondition: 100,
          fenceCondition: 100,
          priestessRing: false,
        },
        unlockedDecorationMax: settings.capacity,
        useIntent: 'burial',
        maxActions: settings.useEnhancements ? 48 : 16,
        maxStates: settings.useEnhancements ? 60_000 : 30_000,
        timeLimitMs: settings.useEnhancements ? 1_500 : 900,
        allowExtractions: true,
        allowInsertions: settings.useEnhancements,
        allowEnhancements: settings.useEnhancements,
        allowGold: settings.injectionsEnabled && settings.available.gold,
        requireResurrectionEligibility: false,
        preferFewestActions: false,
        betterSaveSoul: settings.useEnhancements,
        costWeights: DEFAULT_COST_WEIGHTS,
      },
      { includeAlternatives: false },
    )
    return { result, prep, error: null }
  } catch (error) {
    return {
      result: null,
      prep,
      error: error instanceof Error ? error.message : 'Could not calculate a plan.',
    }
  }
}

interface DisplayStep {
  action: PreparationAction
  label: string
  delta: string
  red: number
  white: number
}

const INJECTION_ORDER = new Map(
  INJECTIONS.map((injection, index) => [injection.id, index] as const),
)

function orderedDisplaySteps(
  initial: ReturnType<typeof createQuickPreparation>,
  plan: OptimizationResult['plan'],
  useEnhancements: boolean,
): DisplayStep[] {
  const original: DisplayStep[] = plan.steps.map((step) => ({
    action: step.action,
    label: step.label,
    delta: step.delta,
    red: step.after.displayedRed,
    white: step.after.totalWhite,
  }))
  if (
    !plan.steps.every(
      (step) => step.action.type === 'applyInjection' || step.action.type === 'extract',
    )
  ) {
    return original
  }

  const injections = plan.steps
    .filter(
      (
        step,
      ): step is typeof step & { action: { type: 'applyInjection'; injectionId: InjectionId } } =>
        step.action.type === 'applyInjection',
    )
    .sort(
      (a, b) =>
        (INJECTION_ORDER.get(a.action.injectionId) ?? 99) -
        (INJECTION_ORDER.get(b.action.injectionId) ?? 99),
    )
  const extractions = plan.steps.filter((step) => step.action.type === 'extract')
  const orderedActions = [...injections, ...extractions].map((step) => step.action)
  let state = clonePreparation(initial)
  const ordered: DisplayStep[] = []
  for (const action of orderedActions) {
    const validation = validateAction(state, action, {
      betterSaveSoul: useEnhancements,
    })
    if (!validation.valid) return original
    const label = describeAction(action)
    const delta = describeActionDelta(action, state)
    state = applyAction(state, action, { betterSaveSoul: useEnhancements })
    const metrics = calculateCorpseMetrics(state.corpse)
    const red = metrics.displayedRed
    const white = metrics.totalWhite
    ordered.push({ action, label, delta, red, white })
  }
  if (
    ordered.at(-1)?.red !== plan.final.displayedRed ||
    ordered.at(-1)?.white !== plan.final.totalWhite
  ) {
    return original
  }
  return ordered
}

function skullLabel(count: number, colour: string): string {
  return `${count} ${colour} skull${count === 1 ? '' : 's'}`
}

function Counter({
  variant,
  value,
  onChange,
  label,
}: {
  variant: 'red' | 'white'
  value: number
  onChange: (value: number) => void
  label: string
}) {
  const inputId = useId()
  return (
    <div className={`counter ${variant}`}>
      <SkullIcon variant={variant} size={38} label={label} />
      <button
        type="button"
        className="counter-step"
        onClick={() => onChange(clamp(value - 1, 0, 40))}
        aria-label={`Decrease ${label}`}
        disabled={value <= 0}
      >
        <Minus />
      </button>
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className="counter-input"
        type="number"
        inputMode="numeric"
        min={0}
        max={40}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value)
          onChange(Number.isFinite(next) ? clamp(next, 0, 40) : 0)
        }}
        aria-label={label}
      />
      <button
        type="button"
        className="counter-step"
        onClick={() => onChange(clamp(value + 1, 0, 40))}
        aria-label={`Increase ${label}`}
        disabled={value >= 40}
      >
        <Plus />
      </button>
    </div>
  )
}

function SettingsDialog({
  settings,
  onChange,
  onClose,
  onReset,
}: {
  settings: SimpleSettings
  onChange: (settings: SimpleSettings) => void
  onClose: () => void
  onReset: () => void
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div
      className="settings-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="settings-head">
          <div>
            <h2 id="settings-title">Settings</h2>
            <p>Tell the planner what your game has available.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X />
          </button>
        </div>
        <div className="settings-body">
          <div className="settings-section">
            <label className="field-label" htmlFor="capacity-select">
              Best grave decorations available
            </label>
            <select
              id="capacity-select"
              className="simple-select"
              value={settings.capacity}
              onChange={(event) =>
                onChange({ ...settings, capacity: Number(event.target.value) as Capacity })
              }
            >
              {CAPACITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="field-help">
              The plan maximises the grave rating your best unlocked decorations can support.
            </p>
          </div>

          <div className="settings-section">
            <span className="field-label">Procedures I have available</span>
            <label className="check-row check-row-wide injection-master">
              <input
                type="checkbox"
                checked={settings.injectionsEnabled}
                onChange={(event) =>
                  onChange({ ...settings, injectionsEnabled: event.target.checked })
                }
              />
              <span>Enable injections</span>
            </label>
            <p className="field-help">
              {settings.injectionsEnabled
                ? 'Injection types are enabled. Uncheck any you do not have yet.'
                : 'Off by default. The plan uses only organ removal. Turn this on to include embalming injections.'}
            </p>
            {settings.injectionsEnabled ? (
              <>
                <div className="settings-checks">
                  {INJECTIONS.map((injection) => (
                    <label className="check-row" key={injection.id}>
                      <input
                        type="checkbox"
                        checked={settings.available[injection.id]}
                        onChange={(event) =>
                          onChange({
                            ...settings,
                            available: {
                              ...settings.available,
                              [injection.id]: event.target.checked,
                            },
                          })
                        }
                      />
                      <span>{injection.name}</span>
                      <small>
                        {injection.freshnessEffect === 'restore'
                          ? 'freshness'
                          : injection.freshnessEffect === 'preserve'
                            ? 'stops decay'
                            : `${injection.red >= 0 ? '+' : ''}${injection.red}R / ${
                                injection.white >= 0 ? '+' : ''
                              }${injection.white}W`}
                      </small>
                    </label>
                  ))}
                </div>
                <p className="field-help">
                  Unchecked injection types are never recommended. Each enabled type is treated as
                  single-use stock.
                </p>
              </>
            ) : null}
          </div>

          <div className="settings-section">
            <label className="check-row check-row-wide">
              <input
                type="checkbox"
                checked={settings.useEnhancements}
                onChange={(event) =>
                  onChange({
                    ...settings,
                    useEnhancements: event.target.checked,
                    ...(event.target.checked
                      ? {
                          capacity: settings.capacity === 12 ? 26 : settings.capacity,
                          sinShards: settings.sinShards || 36,
                        }
                      : {}),
                  })
                }
              />
              <span>Use Better Save Soul organ enhancement</span>
            </label>
            <p className="field-help">
              This can produce longer plans and spend Sin Shards. It requires the Organ Workbench.
            </p>
            {settings.useEnhancements ? (
              <div className="shard-field">
                <label className="field-label" htmlFor="shards-input">
                  Sin Shards available
                </label>
                <input
                  id="shards-input"
                  className="simple-number"
                  type="number"
                  min={0}
                  max={9999}
                  value={settings.sinShards}
                  onChange={(event) =>
                    onChange({
                      ...settings,
                      sinShards: clamp(Number(event.target.value) || 0, 0, 9999),
                    })
                  }
                />
              </div>
            ) : null}
          </div>

          <div className="settings-note">
            <Info />
            <p>
              The planner assumes a complete, unmodified corpse with the visible counts you enter.
              It does not modify your game.
            </p>
          </div>
        </div>
        <div className="settings-actions">
          <button type="button" className="button ghost" onClick={onReset}>
            <RotateCcw /> Reset defaults
          </button>
          <button type="button" className="button primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

export function SimpleCorpseApp() {
  const [initial] = useState(loadStoredState)
  const [input, setInput] = useState<CorpseInput>(initial.input)
  const [settings, setSettings] = useState<SimpleSettings>(initial.settings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const deferredInput = useDeferredValue(input)
  const deferredSettings = useDeferredValue(settings)

  const computation = useMemo(
    () => computePlan(deferredInput, deferredSettings),
    [deferredInput, deferredSettings],
  )
  const current = useMemo(
    () =>
      calculateCorpseMetrics(
        createQuickPreparation({
          signedRed: input.red,
          signedWhite: input.white,
          freshness: input.freshness,
        }).corpse,
      ),
    [input.red, input.white, input.freshness],
  )

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          input,
          settings,
        } satisfies StoredSimpleState),
      )
    } catch {
      return
    }
  }, [input, settings])

  const plan = computation.error || !computation.result ? null : computation.result.plan
  const finalRed = plan?.final.displayedRed ?? current.displayedRed
  const finalWhite = plan?.final.totalWhite ?? current.totalWhite
  const maxGrave = plan?.final.maxGraveRating ?? 0
  const finalState = plan?.finalState ?? computation.prep
  const zombie = calculateZombieMetrics(finalState.corpse)
  const steps = useMemo(
    () => (plan ? orderedDisplaySteps(computation.prep, plan, settings.useEnhancements) : []),
    [computation.prep, plan, settings.useEnhancements],
  )
  const injections = steps.filter((step) => step.action.type === 'applyInjection').length
  const sinShards = plan?.resourceUsage.sinShards ?? 0
  const whiteGain = finalWhite - (plan?.initial.totalWhite ?? current.totalWhite)
  const isUpdating = deferredInput !== input || deferredSettings !== settings
  const selectedInjectionCount = settings.injectionsEnabled
    ? INJECTIONS.filter((injection) => settings.available[injection.id]).length
    : 0
  const planStatus = plan
    ? plan.steps.length === 0
      ? 'Already prepared'
      : computation.result?.proven
        ? 'Optimal plan'
        : 'Best plan found'
    : 'No plan available'
  const planModeText = !settings.injectionsEnabled
    ? 'Organ removal only. Enable injections in settings for a stronger plan.'
    : selectedInjectionCount === 0
      ? 'Injection types are enabled, but none are selected. Organ removal only.'
      : 'Using the injection types you have marked as available.'

  const updateInput = (patch: Partial<CorpseInput>) => {
    setInput((previous) => ({ ...previous, ...patch }))
  }

  const copyPlan = async () => {
    if (!plan || plan.steps.length === 0) return
    const lines = [
      'Graveyard Keeper corpse plan',
      `Start: ${plan.initial.displayedRed} red / ${plan.initial.totalWhite} white, ${Math.round(
        plan.initial.freshness,
      )}% freshness`,
      '',
      ...steps.map(
        (step, index) =>
          `${index + 1}. ${step.label}${step.delta ? ` (${step.delta})` : ''} → ${step.red} red / ${step.white} white`,
      ),
      '',
      `Finish: ${finalRed} red / ${finalWhite} white`,
      `Maximum grave rating: ${maxGrave >= 0 ? '+' : ''}${maxGrave}`,
      `Zombie efficiency: ${roundHalfEven(zombie.efficiencyPercent)}%`,
    ]
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this preparation plan:', text)
    }
  }

  return (
    <div className="simple-shell">
      <header className="simple-header">
        <div className="simple-brand">
          <div className="brand-emblem">
            <SkullIcon variant="white" size={25} />
          </div>
          <div>
            <h1>Graveyard Keeper Companion</h1>
            <p>Corpse preparation, without the spreadsheet.</p>
          </div>
        </div>
        <button
          type="button"
          className="icon-button settings-button"
          aria-label="Open settings"
          title="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings />
        </button>
      </header>

      <main className="simple-main">
        <div className="corpse-grid">
          <section className="simple-card current-card">
            <div className="card-heading">
              <div>
                <h2>Current corpse</h2>
                <p>Enter the numbers shown on the corpse.</p>
              </div>
              <span className="live-pill">Your input</span>
            </div>
            <div className="skull-input-row">
              <Counter
                variant="red"
                value={input.red}
                onChange={(red) => updateInput({ red })}
                label="Red skulls"
              />
              <Counter
                variant="white"
                value={input.white}
                onChange={(white) => updateInput({ white })}
                label="White skulls"
              />
            </div>
            <div className="freshness-row">
              <div>
                <span className="field-label">Freshness</span>
                <span className="freshness-lost">
                  {current.freshness.greenSkulls > 0
                    ? `${current.freshness.greenSkulls} white lost to decay`
                    : 'No decay loss'}
                </span>
              </div>
              <div className="freshness-value">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={input.freshness}
                  onChange={(event) =>
                    updateInput({
                      freshness: clamp(Number(event.target.value) || 0, 0, 100),
                    })
                  }
                  aria-label="Freshness percentage"
                />
                <span>%</span>
              </div>
            </div>
            <input
              className="simple-range"
              type="range"
              min={0}
              max={100}
              value={input.freshness}
              onChange={(event) => updateInput({ freshness: Number(event.target.value) })}
              aria-label="Freshness slider"
            />
            <div className="range-scale">
              <span>0%</span>
              <span>100%</span>
            </div>
          </section>

          <section className={`simple-card optimized-card ${isUpdating ? 'is-updating' : ''}`}>
            <div className="card-heading">
              <div>
                <h2>Optimized corpse</h2>
                <p>{planStatus}</p>
              </div>
              {plan?.steps.length ? <span className="optimal-pill">Best use</span> : null}
            </div>
            <div className="skull-result-row">
              <div className="result-counter red">
                <SkullIcon variant="red" size={38} label={skullLabel(finalRed, 'red')} />
                <strong>{finalRed}</strong>
              </div>
              <div className="result-counter">
                <SkullIcon variant="white" size={38} label={skullLabel(finalWhite, 'white')} />
                <strong>{finalWhite}</strong>
              </div>
            </div>
            <div className="result-rows">
              <div className="result-row">
                <span>Maximum grave rating</span>
                <strong className="green-text">
                  {maxGrave > 0 ? '+' : ''}
                  {maxGrave}
                </strong>
              </div>
              <div className="result-row">
                <span>Zombie efficiency</span>
                <strong>{roundHalfEven(zombie.efficiencyPercent)}%</strong>
              </div>
            </div>
            {isUpdating ? <span className="updating">Updating plan…</span> : null}
          </section>
        </div>

        <section className="simple-card plan-card">
          <div className="plan-heading">
            <div>
              <h2>Recommended preparation</h2>
              <p>{planModeText}</p>
            </div>
            <span className="step-count">
              {steps.length} {steps.length === 1 ? 'step' : 'steps'}
            </span>
          </div>

          {computation.error ? (
            <div className="empty-plan">
              <Info />
              <p>{computation.error}</p>
            </div>
          ) : steps.length === 0 ? (
            <div className="empty-plan">
              <Check />
              <div>
                <strong>No preparation needed.</strong>
                <p>
                  With these procedures and decoration target, this corpse is already as useful as
                  it can be.
                </p>
              </div>
            </div>
          ) : (
            <ol className="steps-list">
              {steps.map((step, index) => (
                <li className="step-row" key={`${index}-${step.label}`}>
                  <span className="step-number">{index + 1}</span>
                  <span className="step-name">
                    {step.label}
                    <small>{step.delta}</small>
                  </span>
                  <span className="step-skulls">
                    <span>
                      <SkullIcon variant="red" size={14} />
                      {step.red}
                    </span>
                    <span>
                      <SkullIcon variant="white" size={14} />
                      {step.white}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}

          {!computation.error && steps.length > 0 ? (
            <button
              type="button"
              className="button primary plan-button"
              onClick={() => void copyPlan()}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Plan copied' : 'Copy preparation plan'}
            </button>
          ) : null}
          <p className="assumption">Recommendations only. Nothing here changes your game.</p>
        </section>

        <div className="summary-grid">
          <div className="summary-card">
            <strong>
              {whiteGain >= 0 ? '+' : ''}
              {whiteGain} <span>W</span>
            </strong>
            <p>White skulls gained</p>
          </div>
          <div className="summary-card">
            <strong>{injections}</strong>
            <p>{injections === 1 ? 'Injection' : 'Injections'}</p>
          </div>
          <div className="summary-card">
            <strong>{sinShards}</strong>
            <p>Sin Shards</p>
          </div>
        </div>

        <footer className="simple-footer">
          <span>Unofficial fan-made companion · Not affiliated with the game’s creators.</span>
          <span>Your data stays in this browser.</span>
        </footer>
      </main>

      {settingsOpen ? (
        <SettingsDialog
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
          onReset={() => {
            setInput({ ...DEFAULT_INPUT })
            setSettings(structuredClone(DEFAULT_SETTINGS))
          }}
        />
      ) : null}
    </div>
  )
}
