import { useState } from 'react'
import {
  AlertTriangle,
  ArrowDownToLine,
  FlaskConical,
  Info,
  RotateCcw,
  Scissors,
  Stethoscope,
  Undo2,
  Redo2,
  Plus,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { CalculatorSession } from '../../state/types'
import type { PreparationAction } from '../../domain/actions'
import {
  calculateActionCost,
  describeActionDelta,
  validateAction,
  type ActionValidation,
} from '../../domain/actions'
import { ALL_FAMILIES, INJECTIONS, PART_BY_FAMILY } from '../../data/parts'
import { calculateCorpseMetrics } from '../../domain/corpse'
import { Badge, EmptyState, Notice } from '../../components/ui'
import { formatSigned } from '../../domain/utils'

interface ActionSimulatorProps {
  session: CalculatorSession
}

type SimulatorTab = 'autopsy' | 'embalming'

function ActionRow({
  label,
  effect,
  meta,
  validation,
  onClick,
  used,
}: {
  label: string
  effect: string
  meta?: string
  validation: ActionValidation
  onClick: () => void
  used?: boolean
}) {
  return (
    <button
      type="button"
      className="action-card"
      onClick={onClick}
      disabled={!validation.valid}
      title={validation.reason ?? undefined}
    >
      <span className="action-name">
        {label}
        {used ? <Badge>used</Badge> : null}
      </span>
      <span className="action-effect">{effect}</span>
      <span className="action-meta">
        {meta ? <span>{meta}</span> : null}
        <Plus />
      </span>
      {!validation.valid && validation.reason ? (
        <span className="action-reason">{validation.reason}</span>
      ) : null}
      {validation.warnings.length > 0 ? (
        <span className="action-reason" style={{ color: 'var(--gold)' }}>
          {validation.warnings.join(' ')}
        </span>
      ) : null}
    </button>
  )
}

export function ActionSimulator({ session }: ActionSimulatorProps) {
  const { data, calculatorApply, calculatorUndo, calculatorRedo, calculatorJump, calculatorReset } =
    useApp()
  const [tab, setTab] = useState<SimulatorTab>('autopsy')
  const [error, setError] = useState<string | null>(null)
  const prep = session.prep
  const metrics = calculateCorpseMetrics(prep.corpse)

  const apply = (action: PreparationAction) => {
    const result = calculatorApply(action)
    setError(result.error)
  }

  const presentParts = ALL_FAMILIES.filter((family) => Boolean(prep.corpse.parts[family]))
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">Manual simulation</span>
          <h2 className="panel-title">Preparation bench</h2>
          <p className="panel-hint">
            Each action is checked against the current corpse state. The game is never modified.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="button icon small"
            onClick={() => calculatorUndo()}
            disabled={session.historyIndex <= 0}
            aria-label="Undo action"
            title="Undo"
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="button icon small"
            onClick={() => calculatorRedo()}
            disabled={session.historyIndex >= session.history.length - 1}
            aria-label="Redo action"
            title="Redo"
          >
            <Redo2 />
          </button>
          <button
            type="button"
            className="button icon small"
            onClick={() => {
              calculatorReset()
              setError(null)
            }}
            aria-label="Reset simulation"
            title="Reset simulation"
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <div className="panel-body stack-sm">
        {error ? (
          <Notice tone="danger" onDismiss={() => setError(null)}>
            {error}
          </Notice>
        ) : null}
        <div className="tabs-inline" role="tablist" aria-label="Procedure type">
          <button
            type="button"
            role="tab"
            className="tab-button"
            aria-selected={tab === 'autopsy'}
            onClick={() => setTab('autopsy')}
          >
            <Scissors size={13} /> Autopsy
          </button>
          <button
            type="button"
            role="tab"
            className="tab-button"
            aria-selected={tab === 'embalming'}
            onClick={() => setTab('embalming')}
          >
            <FlaskConical size={13} /> Embalming
          </button>
        </div>

        {tab === 'autopsy' ? (
          <div className="stack-sm">
            <div className="row-between">
              <span className="field-label">
                <span className="label-main">Remove present organs</span>
              </span>
              <span className="tiny faint">
                {presentParts.length} part{presentParts.length === 1 ? '' : 's'} in body
              </span>
            </div>
            <div className="action-list">
              {presentParts.length === 0 ? (
                <EmptyState
                  icon={<Stethoscope />}
                  title="No organs in this assembly"
                  action={
                    <a className="button small secondary" href="#/organs">
                      Open Organ Workshop
                    </a>
                  }
                >
                  Add organs in the workshop or load the calculator corpse.
                </EmptyState>
              ) : null}
              {presentParts.map((family) => {
                const part = prep.corpse.parts[family]
                if (!part) return null
                const action: PreparationAction = { type: 'extract', family }
                const validation = validateAction(prep, action, {
                  betterSaveSoul: data.settings.dlc.betterSaveSoul,
                })
                return (
                  <ActionRow
                    key={`remove-${family}`}
                    label={`Remove ${PART_BY_FAMILY[family].name.toLowerCase()}`}
                    effect={describeActionDelta(action, prep)}
                    meta={`weight ${calculateActionCost(action, data.settings.costWeights)}`}
                    validation={validation}
                    onClick={() => apply(action)}
                  />
                )
              })}
            </div>

            {prep.tray.length > 0 ? (
              <div className="subpanel">
                <div className="row-between" style={{ marginBottom: 7 }}>
                  <span className="field-label" style={{ margin: 0 }}>
                    <span className="label-main">Preparation tray</span>
                  </span>
                  <Badge>{prep.tray.length} spare</Badge>
                </div>
                <div className="tray">
                  {prep.tray.map((organ) => {
                    const action: PreparationAction = { type: 'insert', organId: organ.id }
                    const validation = validateAction(prep, action, {
                      betterSaveSoul: data.settings.dlc.betterSaveSoul,
                    })
                    return (
                      <span className="tray-chip" key={organ.id}>
                        <strong>
                          {organ.dark ? 'Dark ' : ''}
                          {PART_BY_FAMILY[organ.family].name}
                        </strong>
                        <span>
                          {formatSigned(organ.red)}R/{formatSigned(organ.white)}W
                        </span>
                        <button
                          type="button"
                          className="button small"
                          onClick={() => apply(action)}
                          disabled={!validation.valid}
                          title={validation.reason ?? 'Insert this organ'}
                        >
                          <ArrowDownToLine size={12} /> Insert
                        </button>
                      </span>
                    )
                  })}
                </div>
                <p className="field-help">
                  Extracted organs stay available here. Inserting one reverses its contribution.
                </p>
              </div>
            ) : null}

            <div className="subpanel">
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: '0.8rem' }}>Record a surgical mistake</strong>
                  <p className="field-help" style={{ marginTop: 2 }}>
                    Each mistake adds +1 red and -1 white. Random failures are not predicted.
                  </p>
                </div>
                <button
                  type="button"
                  className="button small"
                  onClick={() => apply({ type: 'recordMistake' })}
                >
                  <AlertTriangle size={13} /> Add mistake
                </button>
              </div>
            </div>

            {session.mode === 'quick' ? (
              <p className="tiny faint">
                Quick mode cannot extract the aggregated heart, brain or intestines individually.
                Use the Organ Workshop for exact important-organ control.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="stack-sm">
            <div className="row-between">
              <span className="field-label">
                <span className="label-main">Apply one injection</span>
              </span>
              <span className="tiny faint">
                {prep.corpse.injections.length} used · {metrics.displayedRed}R /{' '}
                {metrics.totalWhite}W
              </span>
            </div>
            <div className="action-list">
              {INJECTIONS.map((injection) => {
                const used = prep.corpse.injections.includes(injection.id)
                const stock = prep.resources.injections[injection.id]
                const action: PreparationAction = {
                  type: 'applyInjection',
                  injectionId: injection.id,
                }
                const validation = validateAction(prep, action, {
                  betterSaveSoul: data.settings.dlc.betterSaveSoul,
                })
                return (
                  <ActionRow
                    key={injection.id}
                    label={`${injection.name} injection`}
                    effect={`${describeActionDelta(action, prep)} · stock ${stock}`}
                    meta={`weight ${calculateActionCost(action, data.settings.costWeights)}`}
                    validation={validation}
                    onClick={() => apply(action)}
                    used={used}
                  />
                )
              })}
            </div>
            <p className="field-help">
              Negative red effects are checked against displayed red, not signed red. Each injection
              type can be used once. Stock is a simulation budget set in Settings.
            </p>
            {prep.corpse.injections.length > 0 ? (
              <div className="tray">
                {prep.corpse.injections.map((id) => (
                  <span key={id} className="pill">
                    <CheckIcon /> {INJECTIONS.find((injection) => injection.id === id)?.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        )}

        <div className="divider" />

        <div className="row-between">
          <span className="field-label">
            <span className="label-main">Action history</span>
          </span>
          <span className="tiny faint">
            {session.historyIndex} of {session.history.length - 1} steps
          </span>
        </div>
        <div className="history">
          {session.history.map((snapshot, index) => {
            const entry = index === 0 ? null : session.log[index - 1]
            const snapshotMetrics = calculateCorpseMetrics(snapshot.corpse)
            const isCurrent = index === session.historyIndex
            return (
              <button
                type="button"
                key={`${index}-${entry?.timestamp ?? 'start'}`}
                className={`history-entry ${index === 0 ? 'initial' : ''} ${
                  isCurrent ? 'current' : ''
                }`}
                onClick={() => calculatorJump(index)}
                aria-current={isCurrent ? 'step' : undefined}
                style={{ font: 'inherit', textAlign: 'left' }}
              >
                <span className="history-index">{index}</span>
                <span className="history-main">
                  <strong>{index === 0 ? 'Starting state' : (entry?.label ?? 'Plan step')}</strong>
                  <small>
                    {index === 0
                      ? `${snapshotMetrics.displayedRed}R / ${snapshotMetrics.totalWhite}W`
                      : `${entry?.delta ?? 'Recorded change'} · ${snapshotMetrics.displayedRed}R / ${snapshotMetrics.totalWhite}W`}
                  </small>
                </span>
                <span className="history-actions">
                  {isCurrent ? <Badge tone="gold">here</Badge> : <span className="tiny">jump</span>}
                </span>
              </button>
            )
          })}
        </div>
        <div className="notice info">
          <Info />
          <div>
            Undo, redo or click a history entry to travel through simulated states. Applying a plan
            appends each step to this history.
          </div>
        </div>
      </div>
    </section>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
      <path
        d="M3 8.5 6.2 12 13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
