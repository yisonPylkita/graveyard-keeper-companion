import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react'
import { Check, Copy, Info, Minus, Plus, RotateCcw } from 'lucide-react'
import { DLC_DECORATION_MAXIMA } from '../data/decorations'
import { INJECTIONS, PART_BY_FAMILY, STANDARD_FAMILIES } from '../data/parts'
import type { InjectionId, OrganFamily } from '../domain/types'
import {
  applyAction,
  DEFAULT_COST_WEIGHTS,
  describeAction,
  describeActionDelta,
  validateAction,
  type PreparationAction,
} from '../domain/actions'
import { calculateCorpseMetrics, clonePreparation, createQuickPreparation } from '../domain/corpse'
import { calculateZombieMetrics } from '../domain/zombies'
import { optimizePreparation, type OptimizationResult } from '../domain/optimization'
import { clamp, formatSigned, roundHalfEven } from '../domain/utils'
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
}

interface StoredSimpleState {
  version: number
  input: CorpseInput
  settings: SimpleSettings
  removedParts: OrganFamily[]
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
}

const CAPACITY_OPTIONS = DLC_DECORATION_MAXIMA.map((tier) => ({
  value: tier.total,
  label:
    tier.id === 'base'
      ? 'Base game — 12'
      : tier.id === 'gameOfCrone'
        ? 'Game of Crone — 16'
        : 'Better Save Soul — 26',
}))

const PART_ORDER: OrganFamily[] = [...STANDARD_FAMILIES]

const INJECTION_ORDER = new Map(
  INJECTIONS.map((injection, index) => [injection.id, index] as const),
)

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
  }
}

function sanitizeRemovedParts(value: unknown): OrganFamily[] {
  if (!Array.isArray(value)) return []
  return [
    ...new Set(
      value.filter((family): family is OrganFamily =>
        STANDARD_FAMILIES.includes(family as OrganFamily),
      ),
    ),
  ]
}

function loadStoredState(): {
  input: CorpseInput
  settings: SimpleSettings
  removedParts: OrganFamily[]
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        input: { ...DEFAULT_INPUT },
        settings: structuredClone(DEFAULT_SETTINGS),
        removedParts: [],
      }
    }
    const parsed = JSON.parse(raw) as Partial<StoredSimpleState>
    return {
      input: sanitizeInput(parsed.input),
      settings: sanitizeSettings(parsed.settings),
      removedParts: sanitizeRemovedParts(parsed.removedParts),
    }
  } catch {
    return {
      input: { ...DEFAULT_INPUT },
      settings: structuredClone(DEFAULT_SETTINGS),
      removedParts: [],
    }
  }
}

interface PlanComputation {
  result: OptimizationResult | null
  prep: ReturnType<typeof createQuickPreparation>
  error: string | null
}

function computePlan(
  input: CorpseInput,
  settings: SimpleSettings,
  presentParts: OrganFamily[],
): PlanComputation {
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
    presentStandardFamilies: presentParts,
    resources: {
      injections: stock,
      sinShards: 0,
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
        maxActions: 16,
        maxStates: 30_000,
        timeLimitMs: 900,
        allowExtractions: true,
        allowInsertions: false,
        allowEnhancements: false,
        allowGold: settings.injectionsEnabled && settings.available.gold,
        requireResurrectionEligibility: false,
        preferFewestActions: false,
        betterSaveSoul: false,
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
      ): step is typeof step & {
        action: { type: 'applyInjection'; injectionId: InjectionId }
      } => step.action.type === 'applyInjection',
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
    ordered.push({
      action,
      label,
      delta,
      red: metrics.displayedRed,
      white: metrics.totalWhite,
    })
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

function PartTile({
  family,
  removed,
  onRemove,
  onRestore,
}: {
  family: OrganFamily
  removed: boolean
  onRemove: () => void
  onRestore: () => void
}) {
  const part = PART_BY_FAMILY[family]
  const affectsQuality = family !== 'bone'
  return (
    <div className={`part-tile ${removed ? 'removed' : ''}`} title={part.description}>
      <div className="part-head">
        <strong>{part.name}</strong>
        <span className={`part-tag ${affectsQuality ? 'quality' : 'neutral'}`}>
          {affectsQuality ? 'Affects quality' : 'No skull effect'}
        </span>
      </div>
      <div className="part-effects">
        <span>
          <SkullIcon variant="red" size={12} />
          {formatSigned(part.red)}
          <small>R</small>
        </span>
        <span>
          <SkullIcon variant="white" size={12} />
          {formatSigned(part.white)}
          <small>W</small>
        </span>
        <span className="part-effect-note">
          {affectsQuality ? 'while present' : 'removing changes nothing'}
        </span>
      </div>
      <div className="part-actions">
        <span className="part-state">{removed ? 'Removed' : 'In corpse'}</span>
        <button
          type="button"
          className="part-button"
          onClick={removed ? onRestore : onRemove}
          aria-label={`${removed ? 'Restore' : 'Remove'} ${part.name}`}
        >
          {removed ? 'Restore' : 'Remove'}
        </button>
      </div>
    </div>
  )
}

export function SimpleCorpseApp() {
  const [initial] = useState(loadStoredState)
  const [input, setInput] = useState<CorpseInput>(initial.input)
  const [settings, setSettings] = useState<SimpleSettings>(initial.settings)
  const [removedParts, setRemovedParts] = useState<OrganFamily[]>(initial.removedParts)
  const [copied, setCopied] = useState(false)
  const deferredInput = useDeferredValue(input)
  const deferredSettings = useDeferredValue(settings)
  const deferredRemovedParts = useDeferredValue(removedParts)

  const presentParts = useMemo(
    () => PART_ORDER.filter((family) => !deferredRemovedParts.includes(family)),
    [deferredRemovedParts],
  )
  const computation = useMemo(
    () => computePlan(deferredInput, deferredSettings, presentParts),
    [deferredInput, deferredSettings, presentParts],
  )
  const current = useMemo(
    () =>
      calculateCorpseMetrics(
        createQuickPreparation({
          signedRed: input.red,
          signedWhite: input.white,
          freshness: input.freshness,
          presentStandardFamilies: PART_ORDER.filter((family) => !removedParts.includes(family)),
        }).corpse,
      ),
    [input.red, input.white, input.freshness, removedParts],
  )

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 2,
          input,
          settings,
          removedParts,
        } satisfies StoredSimpleState),
      )
    } catch {
      return
    }
  }, [input, settings, removedParts])

  const plan = computation.error || !computation.result ? null : computation.result.plan
  const finalRed = plan?.final.displayedRed ?? input.red
  const finalWhite = plan?.final.totalWhite ?? current.totalWhite
  const maxGrave = plan?.final.maxGraveRating ?? 0
  const finalState = plan?.finalState ?? computation.prep
  const zombie = calculateZombieMetrics(finalState.corpse)
  const steps = useMemo(
    () => (plan ? orderedDisplaySteps(computation.prep, plan, false) : []),
    [computation.prep, plan],
  )
  const injections = steps.filter((step) => step.action.type === 'applyInjection').length
  const whiteGain = finalWhite - (plan?.initial.totalWhite ?? current.totalWhite)
  const redRemoved = (plan?.initial.displayedRed ?? current.displayedRed) - finalRed
  const selectedInjectionCount = settings.injectionsEnabled
    ? INJECTIONS.filter((injection) => settings.available[injection.id]).length
    : 0
  const isUpdating =
    deferredInput !== input ||
    deferredSettings !== settings ||
    deferredRemovedParts !== removedParts
  const planStatus = plan
    ? plan.steps.length === 0
      ? 'Already prepared'
      : computation.result?.proven
        ? 'Optimal plan'
        : 'Best plan found'
    : 'No plan available'
  const planModeText = !settings.injectionsEnabled
    ? 'Organ removal only. Enable injections for a stronger plan.'
    : selectedInjectionCount === 0
      ? 'Injection types are enabled, but none are selected. Organ removal only.'
      : 'Using the injection types you have marked as available.'

  const updateCount = (patch: Partial<Pick<CorpseInput, 'red' | 'white'>>) => {
    setInput((previous) => ({ ...previous, ...patch }))
    if (removedParts.length > 0) setRemovedParts([])
  }

  const updateFreshness = (freshness: number) => {
    setInput((previous) => ({ ...previous, freshness }))
  }

  const removePart = (family: OrganFamily) => {
    if (removedParts.includes(family)) return
    const part = PART_BY_FAMILY[family]
    setInput((previous) => ({
      ...previous,
      red: clamp(previous.red - part.red, 0, 40),
      white: clamp(previous.white - part.white, 0, 40),
    }))
    setRemovedParts((previous) => [...previous, family])
  }

  const restorePart = (family: OrganFamily) => {
    if (!removedParts.includes(family)) return
    const part = PART_BY_FAMILY[family]
    setInput((previous) => ({
      ...previous,
      red: clamp(previous.red + part.red, 0, 40),
      white: clamp(previous.white + part.white, 0, 40),
    }))
    setRemovedParts((previous) => previous.filter((candidate) => candidate !== family))
  }

  const restoreAllParts = () => {
    if (removedParts.length === 0) return
    setInput((previous) => {
      let red = previous.red
      let white = previous.white
      for (const family of removedParts) {
        const part = PART_BY_FAMILY[family]
        red += part.red
        white += part.white
      }
      return {
        ...previous,
        red: clamp(red, 0, 40),
        white: clamp(white, 0, 40),
      }
    })
    setRemovedParts([])
  }

  const copyPlan = async () => {
    if (!plan || steps.length === 0) return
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
      </header>

      <main className="simple-main">
        <div className="corpse-grid">
          <section className="simple-card current-card">
            <div className="card-heading">
              <div>
                <h2>Current corpse</h2>
                <p>Enter the numbers shown on the corpse.</p>
              </div>
              <span className="live-pill">
                {removedParts.length > 0 ? `${removedParts.length} removed` : 'Your input'}
              </span>
            </div>
            <div className="skull-input-row">
              <Counter
                variant="red"
                value={input.red}
                onChange={(red) => updateCount({ red })}
                label="Red skulls"
              />
              <Counter
                variant="white"
                value={input.white}
                onChange={(white) => updateCount({ white })}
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
                    updateFreshness(clamp(Number(event.target.value) || 0, 0, 100))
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
              onChange={(event) => updateFreshness(Number(event.target.value))}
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
              <div className="capacity-row">
                <label htmlFor="capacity-select">Grave decorations</label>
                <select
                  id="capacity-select"
                  className="inline-select"
                  value={settings.capacity}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      capacity: Number(event.target.value) as Capacity,
                    })
                  }
                >
                  {CAPACITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {isUpdating ? <span className="updating">Updating plan…</span> : null}
          </section>
        </div>

        <div className="controls-grid">
          <section className="simple-card parts-card">
            <div className="card-heading">
              <div>
                <h2>Body parts</h2>
                <p>Remove parts to update the corpse and the plan.</p>
              </div>
              <button
                type="button"
                className="mini-button"
                onClick={restoreAllParts}
                disabled={removedParts.length === 0}
              >
                <RotateCcw /> Restore all
              </button>
            </div>
            <div className="parts-grid">
              {PART_ORDER.map((family) => (
                <PartTile
                  key={family}
                  family={family}
                  removed={removedParts.includes(family)}
                  onRemove={() => removePart(family)}
                  onRestore={() => restorePart(family)}
                />
              ))}
            </div>
            <p className="part-footnote">
              <Info />
              Heart, brain and intestines are variable. Their combined contribution is already
              included in the skull counts you entered, so this quick planner does not remove them
              individually. Changing the skull counts directly treats the corpse as having all parts
              again.
            </p>
          </section>

          <section className="simple-card injections-card">
            <div className="card-heading">
              <div>
                <h2>Injections</h2>
                <p>Off by default. Enable only the fluids you have.</p>
              </div>
            </div>
            <label className="master-toggle">
              <input
                type="checkbox"
                checked={settings.injectionsEnabled}
                onChange={(event) =>
                  setSettings({ ...settings, injectionsEnabled: event.target.checked })
                }
              />
              <span>Enable injections</span>
            </label>
            <p className="field-help">
              {settings.injectionsEnabled
                ? 'Each checked injection can be used once in the plan.'
                : 'The plan currently uses only organ removal.'}
            </p>
            {settings.injectionsEnabled ? (
              <div className="injection-grid">
                {INJECTIONS.map((injection) => (
                  <label className="injection-option" key={injection.id}>
                    <input
                      type="checkbox"
                      checked={settings.available[injection.id]}
                      onChange={(event) =>
                        setSettings({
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
                      {injection.red >= 0 ? '+' : ''}
                      {injection.red}R / {injection.white >= 0 ? '+' : ''}
                      {injection.white}W
                    </small>
                  </label>
                ))}
              </div>
            ) : null}
            {settings.injectionsEnabled ? (
              <p className="field-help">
                {selectedInjectionCount === 0
                  ? 'No injection types are selected, so the plan uses organ removal only.'
                  : 'Unchecked injections are never recommended.'}
              </p>
            ) : null}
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
                  With the current parts and injection settings, this corpse is already as useful as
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
            <strong>{redRemoved}</strong>
            <p>Red skulls removed</p>
          </div>
        </div>

        <footer className="simple-footer">
          <span>Unofficial fan-made companion · Not affiliated with the game’s creators.</span>
          <span>Your data stays in this browser.</span>
        </footer>
      </main>
    </div>
  )
}
