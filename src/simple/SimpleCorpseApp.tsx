import { useDeferredValue, useEffect, useId, useMemo, useState, type CSSProperties } from 'react'
import { AlertTriangle, Check, Minus, Plus } from 'lucide-react'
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
import {
  CheckSeal,
  ChurchArt,
  ClipboardArt,
  CornerFlourish,
  Flourish,
  FreshnessArt,
  GraveArt,
  InjectionArt,
  PartArt,
  TransformationArrow,
  ZombieArt,
} from './ledger-art'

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
  allowedRemovals: OrganFamily[]
}

const STORAGE_KEY = 'gkc:keeper-ledger-v1'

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

const PART_ORDER: OrganFamily[] = [...STANDARD_FAMILIES]

const CAPACITY_OPTIONS = DLC_DECORATION_MAXIMA.map((tier) => ({
  value: tier.total,
  short: tier.id === 'base' ? 'Base' : tier.id === 'gameOfCrone' ? 'Crone' : 'Soul',
  full: tier.label,
}))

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

function sanitizeAllowedRemovals(value: unknown): OrganFamily[] {
  if (!Array.isArray(value)) return [...PART_ORDER]
  const allowed = new Set(
    value.filter((family): family is OrganFamily =>
      STANDARD_FAMILIES.includes(family as OrganFamily),
    ),
  )
  return PART_ORDER.filter((family) => allowed.has(family))
}

function loadStoredState(): {
  input: CorpseInput
  settings: SimpleSettings
  allowedRemovals: OrganFamily[]
} {
  const fallback = {
    input: { ...DEFAULT_INPUT },
    settings: structuredClone(DEFAULT_SETTINGS),
    allowedRemovals: [...PART_ORDER],
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<StoredSimpleState>
    return {
      input: sanitizeInput(parsed.input),
      settings: sanitizeSettings(parsed.settings),
      allowedRemovals: sanitizeAllowedRemovals(parsed.allowedRemovals),
    }
  } catch {
    return fallback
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
  allowedRemovals: OrganFamily[],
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
    presentStandardFamilies: allowedRemovals,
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

function injectionEffectLabel(injection: (typeof INJECTIONS)[number]): string {
  if (injection.freshnessEffect === 'restore') return '+50 freshness'
  if (injection.freshnessEffect === 'preserve') return 'stops decay'
  const parts: string[] = []
  if (injection.red !== 0) parts.push(`${formatSigned(injection.red)} R`)
  if (injection.white !== 0) parts.push(`${formatSigned(injection.white)} W`)
  return parts.join(' · ') || 'no skull change'
}

function effectTone(colour: 'red' | 'white', value: number): string {
  if (value === 0) return 'neutral'
  return (colour === 'red' ? value < 0 : value > 0) ? 'good' : 'bad'
}

function actionArt(action: PreparationAction) {
  if (action.type === 'extract') return <PartArt family={action.family} size={27} />
  if (action.type === 'applyInjection') return <InjectionArt id={action.injectionId} size={27} />
  if (action.type === 'insert') return <PartArt family="flesh" size={27} />
  if (action.type === 'enhance') return <SkullIcon variant="white" size={25} />
  return <AlertTriangle size={23} />
}

function SkullCounter({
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
    <div className={`skull-counter ${variant}`}>
      <SkullIcon variant={variant} size={52} />
      <div className="skull-counter-main">
        <label htmlFor={inputId}>{variant === 'red' ? 'Red' : 'White'}</label>
        <input
          id={inputId}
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
      </div>
      <div className="counter-stepper">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1, 0, 40))}
          aria-label={`Decrease ${label}`}
          disabled={value <= 0}
        >
          <Minus />
        </button>
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1, 0, 40))}
          aria-label={`Increase ${label}`}
          disabled={value >= 40}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}

function StatRow({
  icon,
  label,
  detail,
  value,
  tone = 'neutral',
}: {
  icon: React.ReactNode
  label: string
  detail?: string
  value: string
  tone?: 'positive' | 'negative' | 'neutral'
}) {
  return (
    <div className="stat-row">
      <span className="stat-icon">{icon}</span>
      <span className="stat-copy">
        <span>{label}</span>
        {detail ? <small>{detail}</small> : null}
      </span>
      <strong className={`stat-value ${tone}`}>{value}</strong>
    </div>
  )
}

function SectionBar({
  id,
  children,
  meta,
}: {
  id: string
  children: React.ReactNode
  meta?: React.ReactNode
}) {
  return (
    <div className="section-bar">
      <h2 id={id}>
        <span className="bar-ornament" aria-hidden="true" />
        {children}
      </h2>
      {meta ? <span className="section-meta">{meta}</span> : null}
    </div>
  )
}

function PartRow({
  family,
  allowed,
  inPlan,
  onToggle,
}: {
  family: OrganFamily
  allowed: boolean
  inPlan: boolean
  onToggle: () => void
}) {
  const part = PART_BY_FAMILY[family]
  const redEffect = -part.red
  const whiteEffect = -part.white
  return (
    <div className={`part-row ${inPlan ? 'is-planned' : ''} ${allowed ? '' : 'is-kept'}`}>
      <span className="part-icon">
        <PartArt family={family} size={27} />
      </span>
      <span className="part-name">
        {part.name}
        {inPlan ? <span className="plan-flag">In plan</span> : null}
      </span>
      <span
        className={`part-effect ${effectTone('red', redEffect)}`}
        aria-label={`${formatSigned(redEffect)} red skulls if removed`}
        title={`${formatSigned(redEffect)} red skulls if removed`}
      >
        <SkullIcon variant="red" size={16} />
        <b>{formatSigned(redEffect)}</b>
      </span>
      <span
        className={`part-effect ${effectTone('white', whiteEffect)}`}
        aria-label={`${formatSigned(whiteEffect)} white skulls if removed`}
        title={`${formatSigned(whiteEffect)} white skulls if removed`}
      >
        <SkullIcon variant="white" size={16} />
        <b>{formatSigned(whiteEffect)}</b>
      </span>
      <label className={`allow-toggle ${allowed ? 'is-on' : ''}`}>
        <input
          type="checkbox"
          checked={allowed}
          onChange={onToggle}
          aria-label={`Allow removing ${part.name}`}
        />
        <span className="allow-box" aria-hidden="true">
          {allowed ? <Check /> : null}
        </span>
        <span>Allow</span>
      </label>
    </div>
  )
}

export function SimpleCorpseApp() {
  const [initial] = useState(loadStoredState)
  const [input, setInput] = useState<CorpseInput>(initial.input)
  const [settings, setSettings] = useState<SimpleSettings>(initial.settings)
  const [allowedRemovals, setAllowedRemovals] = useState<OrganFamily[]>(initial.allowedRemovals)
  const [copied, setCopied] = useState(false)
  const deferredInput = useDeferredValue(input)
  const deferredSettings = useDeferredValue(settings)
  const deferredAllowedRemovals = useDeferredValue(allowedRemovals)

  const computation = useMemo(
    () => computePlan(deferredInput, deferredSettings, deferredAllowedRemovals),
    [deferredInput, deferredSettings, deferredAllowedRemovals],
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
          allowedRemovals,
        } satisfies StoredSimpleState),
      )
    } catch {
      return
    }
  }, [input, settings, allowedRemovals])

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
  const plannedRemovals = useMemo(
    () =>
      new Set(
        plan?.steps
          .filter((step) => step.action.type === 'extract')
          .map((step) => (step.action.type === 'extract' ? step.action.family : null))
          .filter((family): family is OrganFamily => family !== null) ?? [],
      ),
    [plan],
  )
  const selectedInjectionCount = settings.injectionsEnabled
    ? INJECTIONS.filter((injection) => settings.available[injection.id]).length
    : 0
  const isUpdating =
    deferredInput !== input ||
    deferredSettings !== settings ||
    deferredAllowedRemovals !== allowedRemovals
  const planStatus = !plan
    ? 'No plan available'
    : plan.steps.length === 0
      ? 'Already at its best'
      : computation.result?.proven
        ? 'Optimal plan'
        : 'Best plan found'
  const planModeText = !settings.injectionsEnabled
    ? 'Organ removal only. Enable injections for a stronger plan.'
    : selectedInjectionCount === 0
      ? 'No injections selected. The plan uses removal options only.'
      : 'Uses the selected fluids and permitted removals.'
  const allowedCount = allowedRemovals.length

  const updateCount = (patch: Partial<Pick<CorpseInput, 'red' | 'white'>>) => {
    setInput((previous) => ({ ...previous, ...patch }))
  }

  const updateFreshness = (freshness: number) => {
    setInput((previous) => ({ ...previous, freshness }))
  }

  const toggleAllowedRemoval = (family: OrganFamily) => {
    setAllowedRemovals((previous) =>
      previous.includes(family)
        ? previous.filter((candidate) => candidate !== family)
        : PART_ORDER.filter((candidate) => candidate === family || previous.includes(candidate)),
    )
  }

  const selectCapacity = (capacity: Capacity) => {
    setSettings((previous) => ({ ...previous, capacity }))
  }

  const copyPlan = async () => {
    if (!plan) return
    const lines = [
      'Graveyard Keeper corpse plan',
      `Start: ${plan.initial.displayedRed} red / ${plan.initial.totalWhite} white, ${Math.round(
        plan.initial.freshness,
      )}% freshness`,
      '',
      ...(steps.length > 0
        ? steps.map(
            (step, index) =>
              `${index + 1}. ${step.label}${step.delta ? ` (${step.delta})` : ''} → ${step.red} red / ${step.white} white`,
          )
        : ['No preparation needed.']),
      '',
      `Finish: ${finalRed} red / ${finalWhite} white`,
      `Maximum grave rating: ${maxGrave >= 0 ? '+' : ''}${maxGrave}`,
      `Zombie efficiency: ${roundHalfEven(zombie.efficiencyPercent)}%`,
      `Injections used: ${injections}`,
      `Red skulls removed: ${redRemoved}`,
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
    <div className="ledger-page">
      <article className="ledger" aria-labelledby="ledger-title">
        <CornerFlourish className="corner corner-nw" />
        <CornerFlourish className="corner corner-ne" />
        <CornerFlourish className="corner corner-sw" />
        <CornerFlourish className="corner corner-se" />

        <header className="ledger-header">
          <div className="header-brand">
            <ChurchArt />
            <p className="app-name">Graveyard Keeper Companion</p>
          </div>
          <div className="header-title">
            <h1 id="ledger-title">Keeper’s Ledger</h1>
            <Flourish className="title-flourish" />
          </div>
          <p className="header-subtitle">
            Corpse Preparation
            <span>Calculator</span>
          </p>
        </header>
        <div className="header-rule" aria-hidden="true">
          <span />
          <i />
          <span />
        </div>

        <main className="ledger-main">
          <section className="summary-band" aria-label="Corpse comparison and forecast">
            <div className="summary-panel before-panel">
              <div className="panel-heading">
                <h2>
                  Before <span>(Input)</span>
                </h2>
                <span className="panel-aside">From the donkey</span>
              </div>
              <div className="skull-counters">
                <SkullCounter
                  variant="red"
                  value={input.red}
                  onChange={(red) => updateCount({ red })}
                  label="Red skulls"
                />
                <SkullCounter
                  variant="white"
                  value={input.white}
                  onChange={(white) => updateCount({ white })}
                  label="White skulls"
                />
              </div>
              <div className="freshness-block">
                <div className="freshness-top">
                  <label htmlFor="freshness-percent">
                    <FreshnessArt />
                    Freshness
                  </label>
                  <span className={current.freshness.greenSkulls > 0 ? 'decay-note' : ''}>
                    {current.freshness.greenSkulls > 0
                      ? `${current.freshness.greenSkulls} white lost to decay`
                      : 'No decay loss'}
                  </span>
                  <span className="freshness-number">
                    <input
                      id="freshness-percent"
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
                  </span>
                </div>
                <input
                  className="freshness-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={input.freshness}
                  onChange={(event) => updateFreshness(Number(event.target.value))}
                  aria-label="Freshness slider"
                  style={{ '--freshness': `${input.freshness}%` } as CSSProperties}
                />
                <div className="range-scale" aria-hidden="true">
                  <span>0%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>

            <div className="transformation" aria-hidden="true">
              <TransformationArrow />
            </div>

            <div
              className={`summary-panel after-panel ${isUpdating ? 'is-updating' : ''}`}
              aria-busy={isUpdating}
            >
              <div className="panel-heading">
                <h2>
                  After <span>(Optimized)</span>
                </h2>
                {plan?.steps.length ? <span className="best-use-stamp">Best use</span> : null}
              </div>
              <div className="result-skulls">
                <div className="result-skull red">
                  <SkullIcon variant="red" size={55} label={skullLabel(finalRed, 'red')} />
                  <strong>{finalRed}</strong>
                </div>
                <span className="result-divider" aria-hidden="true" />
                <div className="result-skull">
                  <SkullIcon variant="white" size={55} label={skullLabel(finalWhite, 'white')} />
                  <strong>{finalWhite}</strong>
                </div>
              </div>
              <p className="after-status">
                <span className={`status-dot ${planStatus === 'Optimal plan' ? 'proven' : ''}`} />
                {planStatus}
                {isUpdating ? <em>Updating…</em> : null}
              </p>
            </div>

            <div className="summary-panel forecast-panel">
              <h2 className="sr-only">Optimization statistics</h2>
              <div className="forecast-list">
                <StatRow
                  icon={<GraveArt size={29} />}
                  label="Maximum grave rating"
                  detail={`with ${settings.capacity} decoration slots`}
                  value={`${maxGrave > 0 ? '+' : ''}${maxGrave}`}
                  tone={maxGrave > 0 ? 'positive' : 'neutral'}
                />
                <StatRow
                  icon={<ZombieArt size={29} />}
                  label="Zombie efficiency"
                  value={`${roundHalfEven(zombie.efficiencyPercent)}%`}
                  tone={zombie.efficiencyPercent > 0 ? 'positive' : 'neutral'}
                />
                <StatRow
                  icon={<SkullIcon variant="white" size={27} />}
                  label="White skulls gained"
                  value={`${whiteGain >= 0 ? '+' : ''}${whiteGain}`}
                  tone={whiteGain > 0 ? 'positive' : whiteGain < 0 ? 'negative' : 'neutral'}
                />
                <StatRow
                  icon={<InjectionArt id="restore" size={27} />}
                  label="Injections used"
                  value={`${injections}`}
                  tone="neutral"
                />
              </div>
            </div>
          </section>

          <p className="sr-only" aria-live="polite">
            {`${planStatus}. ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}. ${finalRed} red and ${finalWhite} white skulls.`}
          </p>

          <div className="workspace">
            <section className="ledger-panel setup-panel" aria-labelledby="setup-title">
              <SectionBar id="setup-title" meta={`${allowedCount} of ${PART_ORDER.length} allowed`}>
                Corpse Setup
              </SectionBar>
              <div className="section-body">
                <div className="subsection">
                  <div className="subhead">
                    <div className="subhead-title">
                      <InjectionArt id="glue" size={27} />
                      <h3>
                        Injections <span>(embalming)</span>
                      </h3>
                    </div>
                    <label className="master-toggle">
                      <input
                        type="checkbox"
                        checked={settings.injectionsEnabled}
                        onChange={(event) =>
                          setSettings({ ...settings, injectionsEnabled: event.target.checked })
                        }
                      />
                      <span className="master-box" aria-hidden="true">
                        {settings.injectionsEnabled ? <Check /> : null}
                      </span>
                      <span>Enable injections</span>
                    </label>
                  </div>
                  <div
                    className={`injection-grid ${settings.injectionsEnabled ? '' : 'is-locked'}`}
                    aria-disabled={!settings.injectionsEnabled}
                  >
                    {INJECTIONS.map((injection) => {
                      const injectionOn =
                        settings.injectionsEnabled && settings.available[injection.id]
                      return (
                        <label
                          className={`injection-option ${injectionOn ? 'is-on' : ''}`}
                          key={injection.id}
                          title={injection.description}
                        >
                          <input
                            type="checkbox"
                            checked={injectionOn}
                            disabled={!settings.injectionsEnabled}
                            onChange={(event) =>
                              setSettings({
                                ...settings,
                                available: {
                                  ...settings.available,
                                  [injection.id]: event.target.checked,
                                },
                              })
                            }
                            aria-label={`${injection.name} injection`}
                          />
                          <span className="injection-check" aria-hidden="true">
                            {injectionOn ? <Check /> : null}
                          </span>
                          <InjectionArt id={injection.id} size={23} />
                          <span className="injection-name">{injection.name}</span>
                          <small>{injectionEffectLabel(injection)}</small>
                        </label>
                      )
                    })}
                  </div>
                  <p className="subsection-note">
                    {settings.injectionsEnabled
                      ? 'A checked fluid is available to the planner. It is only used when it improves the corpse.'
                      : 'Injections are off. The plan uses body-part removal only.'}
                  </p>
                </div>

                <div className="subsection-rule" aria-hidden="true" />

                <div className="subsection parts-subsection">
                  <div className="subhead">
                    <div className="subhead-title">
                      <PartArt family="fat" size={27} />
                      <h3>
                        Body Parts <span>(remove only, from a fresh corpse)</span>
                      </h3>
                    </div>
                  </div>
                  <div className="parts-head" aria-hidden="true">
                    <span>Body part</span>
                    <span className="effects-heading">Effect if removed</span>
                    <span className="allow-heading">Allow</span>
                  </div>
                  <div className="parts-list">
                    {PART_ORDER.map((family) => (
                      <PartRow
                        key={family}
                        family={family}
                        allowed={allowedRemovals.includes(family)}
                        inPlan={plannedRemovals.has(family)}
                        onToggle={() => toggleAllowedRemoval(family)}
                      />
                    ))}
                  </div>
                  <p className="subsection-note part-note">
                    Checked parts are options, not actions already taken—the plan only removes a
                    part when that improves the result. Heart, brain and intestines are variable and
                    stay in place; their values are already included in the counts above.
                  </p>
                </div>
              </div>
            </section>

            <section className="ledger-panel plan-panel" aria-labelledby="plan-title">
              <SectionBar
                id="plan-title"
                meta={`${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`}
              >
                Preparation Plan <span className="title-detail">(Ordered)</span>
              </SectionBar>
              <div className="section-body plan-body">
                <div className="plan-summary">
                  <span className={`plan-status ${computation.error ? 'error' : ''}`}>
                    {planStatus}
                  </span>
                  <p>{planModeText}</p>
                </div>

                {computation.error ? (
                  <div className="plan-empty">
                    <AlertTriangle />
                    <div>
                      <h3>No plan available</h3>
                      <p>{computation.error}</p>
                    </div>
                  </div>
                ) : steps.length === 0 ? (
                  <div className="plan-empty">
                    <CheckSeal />
                    <div>
                      <h3>No preparation needed</h3>
                      <p>
                        With these parts and settings, the corpse is already as useful as this
                        planner can make it.
                      </p>
                    </div>
                  </div>
                ) : (
                  <ol className="steps-list">
                    {steps.map((step, index) => (
                      <li className="step-row" key={`${index}-${step.label}`}>
                        <span className="step-diamond" aria-hidden="true">
                          <span>{index + 1}</span>
                        </span>
                        <span className="step-icon">{actionArt(step.action)}</span>
                        <span className="step-copy">
                          <strong>{step.label}</strong>
                          <small>{step.delta}</small>
                        </span>
                        <span
                          className="step-after"
                          aria-label={`After this step: ${skullLabel(step.red, 'red')}, ${skullLabel(step.white, 'white')}`}
                        >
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
                  <div className="plan-tally">
                    <span>{redRemoved} red removed</span>
                    <i aria-hidden="true" />
                    <span>{whiteGain >= 0 ? `+${whiteGain}` : whiteGain} white gained</span>
                  </div>
                ) : null}

                <p className="plan-note">
                  Steps are recommendations only. Nothing here changes your game.
                </p>
              </div>
            </section>
          </div>
        </main>

        <footer className="ledger-actions">
          <div className="decoration-control">
            <GraveArt size={40} />
            <div className="decoration-label">
              <span>Grave decoration</span>
              <small>For grave rating</small>
            </div>
            <fieldset className="segmented">
              <legend className="sr-only">Grave decoration capacity</legend>
              {CAPACITY_OPTIONS.map((option) => (
                <label
                  className={`segment ${settings.capacity === option.value ? 'is-selected' : ''}`}
                  key={option.value}
                  title={`${option.full} — ${option.value} decoration slots`}
                >
                  <input
                    type="radio"
                    name="grave-capacity"
                    value={option.value}
                    checked={settings.capacity === option.value}
                    onChange={() => selectCapacity(option.value)}
                    aria-label={`${option.value}, ${option.full}`}
                  />
                  <span className="segment-number">{option.value}</span>
                  <span className="segment-name">{option.short}</span>
                </label>
              ))}
            </fieldset>
          </div>
          <button
            type="button"
            className={`copy-button ${copied ? 'is-copied' : ''}`}
            onClick={() => void copyPlan()}
            disabled={!plan}
          >
            {copied ? <Check /> : <ClipboardArt />}
            <span>{copied ? 'Plan Copied' : 'Copy Plan'}</span>
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Plan copied to clipboard.' : ''}
          </span>
        </footer>
        <p className="ledger-fineprint">
          Unofficial fan-made companion. Your data stays in this browser.
        </p>
      </article>
      <p className="outside-credit">
        Graveyard Keeper belongs to Lazy Bear Games and tinyBuild. This keeper’s ledger is an
        unofficial field guide.
      </p>
    </div>
  )
}
