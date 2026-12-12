import { useState } from 'react'
import {
  BadgeCheck,
  Ban,
  FlaskConical,
  Info,
  Loader2,
  Sparkles,
  Target,
  Wand2,
  X,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { CalculatorSession } from '../../state/types'
import { useOptimizer } from '../../hooks/useOptimizer'
import {
  describeObjective,
  objectiveNeedsTarget,
  type OptimizationObjective,
  type OptimizationPlan,
} from '../../domain/optimization'
import { maxDecorationForUnlocked } from '../../domain/graveyard'
import { Badge, Notice, NumberField, Stat, Toggle } from '../../components/ui'

interface OptimizerPanelProps {
  session: CalculatorSession
}

const OBJECTIVES: Array<{ id: OptimizationObjective; label: string }> = [
  { id: 'burial-max', label: 'Best burial quality — unlocked decorations' },
  { id: 'burial-current', label: 'Best burial quality — current decorations' },
  { id: 'target-grave', label: 'Cheapest plan to target grave rating' },
  { id: 'target-white', label: 'Cheapest plan to target white skulls' },
  { id: 'potential', label: 'Maximum long-term corpse potential' },
  { id: 'zombie', label: 'Maximum zombie efficiency' },
  { id: 'efficiency', label: 'Best quality improvement per cost' },
]

export function OptimizerPanel({ session }: OptimizerPanelProps) {
  const { data, calculatorApplyPlan, setCalculatorOptimizerPreferences } = useApp()
  const optimizer = useOptimizer()
  const [objective, setObjective] = useState<OptimizationObjective>(
    session.optimizerObjective ?? (session.useIntent === 'zombie' ? 'zombie' : 'burial-max'),
  )
  const [target, setTarget] = useState(session.optimizerTarget ?? 12)
  const [allowGold, setAllowGold] = useState(true)
  const [allowExtractions, setAllowExtractions] = useState(true)
  const [allowInsertions, setAllowInsertions] = useState(true)
  const [allowEnhancements, setAllowEnhancements] = useState(true)
  const [requireEligibility, setRequireEligibility] = useState(session.useIntent === 'zombie')
  const [applyNotice, setApplyNotice] = useState<string | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)

  const maxUnlocked = maxDecorationForUnlocked(
    data.settings.unlockedDecorationIds,
    data.settings.dlc,
  )

  const chooseObjective = (next: OptimizationObjective) => {
    setObjective(next)
    setCalculatorOptimizerPreferences(next, target)
  }

  const chooseTarget = (next: number) => {
    setTarget(next)
    setCalculatorOptimizerPreferences(objective, next)
  }

  const run = async () => {
    setApplyError(null)
    setApplyNotice(null)
    setCalculatorOptimizerPreferences(objective, target)
    try {
      await optimizer.run(session.prep, {
        objective,
        target,
        decorationConfig: session.decorations,
        unlockedDecorationMax: maxUnlocked,
        useIntent: session.useIntent,
        maxActions: data.settings.optimizer.maxActions,
        maxStates: data.settings.optimizer.maxStates,
        timeLimitMs: data.settings.optimizer.timeLimitMs,
        allowExtractions,
        allowInsertions,
        allowEnhancements: allowEnhancements && data.settings.dlc.betterSaveSoul,
        allowGold,
        requireResurrectionEligibility: requireEligibility,
        preferFewestActions: false,
        betterSaveSoul: data.settings.dlc.betterSaveSoul,
        costWeights: data.settings.costWeights,
      })
    } catch {
      return
    }
  }

  const apply = (plan: OptimizationPlan) => {
    const result = calculatorApplyPlan(plan)
    if (result.error) {
      setApplyError(result.error)
      setApplyNotice(null)
    } else {
      setApplyError(null)
      setApplyNotice(`Applied “${plan.label}” to the simulation. Your game was not modified.`)
    }
  }

  const result = optimizer.result

  return (
    <section className="panel accent">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">Automatic planner</span>
          <h2 className="panel-title">Find optimal preparation</h2>
          <p className="panel-hint">
            A legal-state search over injections, extractions, reinsertion and Sin Shard
            enhancement.
          </p>
        </div>
        <Wand2 size={20} color="var(--gold)" aria-hidden="true" />
      </div>
      <div className="panel-body stack-sm">
        <div className="quick-numbers">
          <div className="field">
            <label className="field-label" htmlFor="objective-select">
              <span className="label-main">Objective</span>
            </label>
            <select
              id="objective-select"
              className="select"
              value={objective}
              onChange={(event) => chooseObjective(event.target.value as OptimizationObjective)}
            >
              {OBJECTIVES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <p className="field-help">{describeObjective(objective)}</p>
          </div>
          {objectiveNeedsTarget(objective) ? (
            <NumberField
              label={objective === 'target-grave' ? 'Target grave rating' : 'Target white skulls'}
              value={target}
              min={-2}
              max={30}
              onChange={chooseTarget}
              suffix={objective === 'target-grave' ? 'rating' : 'white'}
              help={
                objective === 'target-grave'
                  ? 'Uses the current headstone, fence and condition.'
                  : 'Uses underlying white skulls, before freshness decay.'
              }
            />
          ) : (
            <div className="subpanel" style={{ minHeight: 74 }}>
              <div className="field-label">
                <span className="label-main">Search target</span>
                <Target size={14} />
              </div>
              <p className="field-help" style={{ marginTop: 5 }}>
                {objective === 'burial-max'
                  ? `Maximum unlocked decoration is ${maxUnlocked}.`
                  : objective === 'zombie'
                    ? 'Efficiency is total white ÷ 40 (minimum 1 white).'
                    : objective === 'efficiency'
                      ? 'Balances grave-rating gain against your relative cost weights.'
                      : 'Maximises the selected outcome across all reachable legal states.'}
              </p>
            </div>
          )}
        </div>

        <details className="disclosure">
          <summary>
            <FlaskConical /> Constraints & simulation stock
          </summary>
          <div className="disclosure-body stack-sm">
            <div className="check-grid">
              <Toggle checked={allowGold} onChange={setAllowGold} label="Allow Gold injection" />
              <Toggle
                checked={allowExtractions}
                onChange={setAllowExtractions}
                label="Allow organ extraction"
              />
              <Toggle
                checked={allowInsertions}
                onChange={setAllowInsertions}
                label="Allow tray reinsertion"
              />
              <Toggle
                checked={allowEnhancements}
                onChange={setAllowEnhancements}
                label="Allow Sin Shard enhancement"
                disabled={!data.settings.dlc.betterSaveSoul}
                description={
                  data.settings.dlc.betterSaveSoul
                    ? 'Uses Sin Shards from the simulated stock.'
                    : 'Enable Better Save Soul first.'
                }
              />
              <Toggle
                checked={requireEligibility}
                onChange={setRequireEligibility}
                label="Require resurrection eligibility"
                description="Final freshness must stay at or above 90%."
              />
            </div>
            <div className="row-between tiny faint">
              <span>
                Search budget: {data.settings.optimizer.maxStates.toLocaleString()} states ·{' '}
                {data.settings.optimizer.maxActions} actions ·{' '}
                {data.settings.optimizer.timeLimitMs.toLocaleString()} ms
              </span>
              <a href="#/settings">Adjust in Settings</a>
            </div>
            <p className="field-help">
              Simulation stock: {session.prep.resources.sinShards} Sin Shards ·{' '}
              {Object.entries(session.prep.resources.injections)
                .filter(([, count]) => count > 0)
                .map(([id, count]) => `${id} ${count}`)
                .join(' · ')}
            </p>
          </div>
        </details>

        <div className="button-row">
          <button
            type="button"
            className="button primary"
            onClick={() => void run()}
            disabled={optimizer.running}
          >
            {optimizer.running ? <Loader2 className="spin" /> : <Wand2 />}
            {optimizer.running ? 'Searching…' : 'Find optimal preparation'}
          </button>
          {optimizer.running ? (
            <button type="button" className="button" onClick={optimizer.cancel}>
              <X /> Cancel
            </button>
          ) : null}
          {result ? (
            <button type="button" className="button ghost" onClick={optimizer.clear}>
              Clear result
            </button>
          ) : null}
        </div>
        {optimizer.running ? (
          <p className="tiny faint">
            Explored {optimizer.statesExplored.toLocaleString()} states. The UI stays responsive;
            cancellation keeps the previous result unavailable.
          </p>
        ) : null}
        {optimizer.error ? (
          <Notice tone="danger" onDismiss={optimizer.clear}>
            {optimizer.error}
          </Notice>
        ) : null}
        {applyError ? (
          <Notice tone="danger" onDismiss={() => setApplyError(null)}>
            {applyError}
          </Notice>
        ) : null}
        {applyNotice ? (
          <Notice tone="success" onDismiss={() => setApplyNotice(null)}>
            {applyNotice}
          </Notice>
        ) : null}

        {result ? (
          <div className="stack-sm" style={{ marginTop: 4 }}>
            <div className="plan-summary">
              <div>
                <div className="row">
                  <Badge tone={result.proven ? 'green' : 'gold'}>
                    {result.proven ? (
                      <>
                        <BadgeCheck /> Proven optimal
                      </>
                    ) : (
                      'Best found'
                    )}
                  </Badge>
                  {objectiveNeedsTarget(result.objective) ? (
                    <Badge tone={result.plan.final.metric >= result.target ? 'gold' : 'red'}>
                      {result.plan.final.metric >= result.target
                        ? 'Target reached'
                        : 'Target not reached'}
                    </Badge>
                  ) : null}
                  <span className="tiny faint">
                    {result.statesExplored.toLocaleString()} states · {result.searchMs} ms
                  </span>
                </div>
                <div className="plan-score" style={{ marginTop: 7 }}>
                  <strong>{result.plan.final.metric}</strong>
                  <span className="small muted">
                    {result.objective === 'burial-max'
                      ? 'maximum unlocked grave'
                      : result.objective === 'burial-current'
                        ? 'current grave rating'
                        : result.objective === 'zombie' || result.objective === 'target-white'
                          ? 'white skulls'
                          : result.objective === 'potential'
                            ? 'potential score'
                            : result.objective === 'target-grave' ||
                                result.objective === 'efficiency'
                              ? 'grave rating'
                              : 'goal metric'}
                  </span>
                </div>
              </div>
              <div className="align-right">
                <div className="tiny faint">Initial → final</div>
                <div className="small" style={{ color: 'var(--parchment)' }}>
                  current grave {result.plan.initial.graveRating} → {result.plan.final.graveRating}{' '}
                  · {result.plan.initial.totalWhite} → {result.plan.final.totalWhite} white
                </div>
                <div className="tiny faint" style={{ marginTop: 2 }}>
                  {result.plan.resourceUsage.operations} operations · relative cost{' '}
                  {result.plan.resourceUsage.relativeCost}
                </div>
              </div>
            </div>

            <div className="stat-grid">
              <Stat
                label="Final grave"
                value={
                  result.plan.final.graveRating > 0
                    ? `+${result.plan.final.graveRating}`
                    : result.plan.final.graveRating
                }
                tone={result.plan.final.graveRating < 0 ? 'red' : 'gold'}
                hint="With current decorations."
              />
              <Stat
                label="Max unlocked"
                value={result.plan.final.maxGraveRating}
                hint={`${result.plan.final.maxDecoration} decoration capacity.`}
              />
              <Stat
                label="Final corpse"
                value={`${result.plan.final.displayedRed}R / ${result.plan.final.totalWhite}W`}
                tone="ivory"
                hint={`${result.plan.final.usableWhite} usable at ${Math.round(
                  result.plan.final.freshness,
                )}% freshness.`}
              />
              <Stat
                label="Zombie"
                value={`${result.plan.final.zombiePercent.toFixed(1)}%`}
                tone="positive"
                hint={
                  result.plan.final.resurrectionEligible ? 'Resurrectable.' : 'Not resurrectable.'
                }
              />
              <Stat
                label="Sin Shards used"
                value={result.plan.resourceUsage.sinShards}
                hint="Enhancement consumption."
              />
              <Stat
                label="Injection stock used"
                value={Object.values(result.plan.resourceUsage.injections).reduce(
                  (total, value) => total + (value ?? 0),
                  0,
                )}
                hint="Simulated inventory only."
              />
            </div>

            {result.plan.steps.length > 0 ? (
              <ol className="plan-steps">
                {result.plan.steps.map((step, index) => (
                  <li className="plan-step" key={`${index}-${step.label}`}>
                    <span className="plan-step-index">{index + 1}</span>
                    <span className="plan-step-main">
                      <strong>{step.label}</strong>
                      <small>{step.delta}</small>
                    </span>
                    <span className="plan-step-scores">
                      <strong>
                        {step.after.graveRating > 0 ? '+' : ''}
                        {step.after.graveRating} grave
                      </strong>
                      {step.after.displayedRed}R / {step.after.totalWhite}W
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <Notice tone="info">
                No actions are needed for this objective from the current corpse state.
              </Notice>
            )}

            <div className="button-row">
              <button type="button" className="button primary" onClick={() => apply(result.plan)}>
                <Sparkles /> Apply plan to simulation
              </button>
              <span className="tiny faint" style={{ alignSelf: 'center' }}>
                Applying never modifies the game.
              </span>
            </div>

            {result.alternatives.length > 0 ? (
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>
                  <span className="label-main">Meaningful alternatives</span>
                </div>
                <div className="alternatives">
                  {result.alternatives.map((alternative) => (
                    <div className="alternative" key={alternative.label}>
                      <div className="alternative-main">
                        <strong>{alternative.label}</strong>
                        <span>
                          {alternative.steps.length} steps · {alternative.final.graveRating} grave ·{' '}
                          {alternative.final.totalWhite} white · cost{' '}
                          {alternative.resourceUsage.relativeCost}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="button small"
                        onClick={() => apply(alternative)}
                      >
                        Use this
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <details className="disclosure">
              <summary>
                <Info /> Assumptions, notes and search limits
              </summary>
              <div className="disclosure-body">
                <ul className="assumption-list">
                  {result.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                  {result.assumptions.map((assumption) => (
                    <li key={assumption}>{assumption}</li>
                  ))}
                </ul>
              </div>
            </details>
            {!result.proven ? (
              <div className="notice warning">
                <Ban />
                <div>
                  This is a best-found result, not a proof of global optimality. Raise the search
                  budget in Settings or simplify the objective to search further.
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
