import { useState } from 'react'
import { AlertTriangle, Clock, Info, Plus, Skull, Sparkles, Trash2, Zap } from 'lucide-react'
import { useApp } from '../../state/useApp'
import { calculateCorpseMetrics } from '../../domain/corpse'
import {
  calculateZombieMetrics,
  estimatedProductionSeconds,
  relativeTimeMultiplier,
} from '../../domain/zombies'
import { roundHalfEven } from '../../domain/utils'
import type { ZombieCandidate } from '../../state/types'
import {
  Badge,
  EmptyState,
  Modal,
  Notice,
  NumberField,
  NumberInput,
  SectionHeading,
  Stat,
  TextInput,
} from '../../components/ui'
import { SkullIcon } from '../../components/SkullIcon'

export function ZombiesPage() {
  const { data, addZombieCandidate, addCurrentAsZombie, deleteZombieCandidate } = useApp()
  const metrics = calculateCorpseMetrics(data.calculator.prep.corpse)
  const currentZombie = calculateZombieMetrics(data.calculator.prep.corpse)
  const showZombieDecimals = data.settings.display.showZombieDecimals
  const currentEfficiencyLabel = showZombieDecimals
    ? `${currentZombie.efficiencyPercent.toFixed(1)}%`
    : `${currentZombie.gameRoundedPercent}%`
  const [modalOpen, setModalOpen] = useState(false)
  const [name, setName] = useState('Zombie candidate')
  const [white, setWhite] = useState(currentZombie.totalWhite)
  const [freshness, setFreshness] = useState(Math.round(currentZombie.freshness))
  const [notes, setNotes] = useState('')
  const [baseSeconds, setBaseSeconds] = useState(2)
  const [notice, setNotice] = useState<string | null>(null)

  const candidates = [...data.zombieCandidates].sort(
    (a, b) => b.totalWhite - a.totalWhite || b.freshness - a.freshness,
  )
  const candidateMetrics = (candidate: ZombieCandidate) => {
    const efficiency = (Math.max(1, candidate.totalWhite) / 40) * 100
    return {
      efficiency,
      gamePercent: roundHalfEven(efficiency),
      eligible: candidate.freshness >= 90,
      production: estimatedProductionSeconds(baseSeconds, efficiency),
      multiplier: relativeTimeMultiplier(efficiency),
    }
  }

  const openAdd = () => {
    setName('Zombie candidate')
    setWhite(currentZombie.totalWhite)
    setFreshness(Math.round(currentZombie.freshness))
    setNotes('')
    setModalOpen(true)
  }

  const add = () => {
    addZombieCandidate({
      name: name.trim() || 'Zombie candidate',
      notes,
      totalWhite: Math.max(0, Math.round(white)),
      freshness,
    })
    setModalOpen(false)
    setNotice(`Added “${name.trim() || 'Zombie candidate'}” to the comparison list.`)
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Resurrection planning</span>
          <h1>Zombie Calculator</h1>
          <p className="page-lead">
            Zombie work efficiency follows underlying white skulls. Red skulls do not slow a zombie,
            and burial decay does not reduce efficiency — but a corpse below 90% freshness cannot be
            resurrected.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="gold">Efficiency = max(1, white) ÷ 40</Badge>
            <span className="pill">
              <Zap size={12} /> 12 white = 30%
            </span>
            <span className="pill">
              <Skull size={12} /> Red ignored
            </span>
          </div>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              addCurrentAsZombie(
                data.calculator.name === 'New corpse'
                  ? 'Current calculator corpse'
                  : data.calculator.name,
                'Added from current calculator state',
              )
              setNotice('Added the current calculator corpse as a zombie candidate.')
            }}
          >
            <Sparkles /> Add current corpse
          </button>
          <button type="button" className="button primary" onClick={openAdd}>
            <Plus /> Add candidate
          </button>
        </div>
      </header>

      {notice ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Notice>
        </div>
      ) : null}
      {!data.settings.dlc.breakingDead ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone="warning">
            Breaking Dead is disabled in Settings. Zombie content is shown for reference; enable the
            DLC if these mechanics exist in your game.
          </Notice>
        </div>
      ) : null}

      <div className="layout planner-layout">
        <div className="stack">
          <section className="panel accent">
            <div className="panel-header">
              <div>
                <span className="panel-kicker">Live from calculator</span>
                <h2 className="panel-title">Current corpse</h2>
                <p className="panel-hint">{data.calculator.name}</p>
              </div>
              <SkullIcon
                variant="white"
                size={28}
                label={`${currentZombie.totalWhite} white skulls`}
              />
            </div>
            <div className="panel-body stack-sm">
              <div className="stat-grid">
                <Stat
                  label="Zombie efficiency"
                  value={currentEfficiencyLabel}
                  tone="positive"
                  hint={`Game display rounds to ${currentZombie.gameRoundedPercent}%.`}
                />
                <Stat
                  label="Underlying white"
                  value={currentZombie.totalWhite}
                  tone="ivory"
                  hint={`${metrics.freshness.usableWhite} remain usable for burial.`}
                />
                <Stat
                  label="Resurrection"
                  value={currentZombie.resurrectionEligible ? 'Eligible' : 'Blocked'}
                  tone={currentZombie.resurrectionEligible ? 'positive' : 'red'}
                  hint={`${currentZombie.freshness.toFixed(1)}% freshness; threshold 90%.`}
                />
              </div>
              <div className="notice info">
                <Info />
                <div>
                  A high-red corpse can be an excellent zombie. Preparing it for burial and
                  preparing it for resurrection are different objectives: zombie efficiency uses
                  total white before decay, and red skulls can remain.
                </div>
              </div>
              {!currentZombie.resurrectionEligible ? (
                <Notice tone="warning">
                  Restore adds 50 freshness points (capped at 100) and halves the remaining decay
                  multiplier. A manual green-skull override does not change the resurrection
                  threshold.
                </Notice>
              ) : null}
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Comparison"
              title="Saved zombie candidates"
              hint="Sorted by white-skull efficiency. Production time is a general estimate, not a rule for every workstation."
            />
            <div className="panel-body flush">
              {candidates.length === 0 ? (
                <EmptyState
                  icon={<Skull />}
                  title="No zombie candidates saved"
                  action={
                    <button type="button" className="button primary small" onClick={openAdd}>
                      Add a candidate
                    </button>
                  }
                >
                  Add the current calculator corpse or enter a known corpse manually. Red skulls are
                  intentionally irrelevant here.
                </EmptyState>
              ) : (
                <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Candidate</th>
                        <th>White</th>
                        <th>Fresh</th>
                        <th>Efficiency</th>
                        <th>Resurrection</th>
                        <th>Time ×</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {candidates.map((candidate) => {
                        const values = candidateMetrics(candidate)
                        return (
                          <tr key={candidate.id}>
                            <td>
                              <div className="grave-name">
                                <strong>{candidate.name}</strong>
                                {candidate.notes ? (
                                  <span className="tiny faint">{candidate.notes}</span>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <span className="value-pill white">{candidate.totalWhite}W</span>
                            </td>
                            <td>{Math.round(candidate.freshness)}%</td>
                            <td>
                              <strong className="positive">{values.efficiency.toFixed(1)}%</strong>
                              <div className="tiny faint">game {values.gamePercent}%</div>
                            </td>
                            <td>
                              {values.eligible ? (
                                <Badge tone="green">eligible</Badge>
                              ) : (
                                <Badge tone="red">below 90%</Badge>
                              )}
                            </td>
                            <td>
                              {values.multiplier?.toFixed(2) ?? '—'}×
                              <div className="tiny faint">
                                {values.production?.toFixed(1) ?? '—'}s at base {baseSeconds}s
                              </div>
                            </td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="button icon small danger"
                                  onClick={() => deleteZombieCandidate(candidate.id)}
                                  aria-label={`Delete ${candidate.name}`}
                                  title="Delete candidate"
                                >
                                  <Trash2 />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Production time"
              title="Skilled labour estimate"
              hint="Player time is the baseline. Workstation speed multipliers and perks can change the result."
            />
            <div className="panel-body stack-sm">
              <div className="quick-numbers">
                <NumberField
                  label="Player task time"
                  value={baseSeconds}
                  min={1}
                  max={600}
                  step={1}
                  suffix="seconds"
                  onChange={setBaseSeconds}
                  help="Time you would spend doing the same task manually."
                />
                <div className="subpanel">
                  <div className="field-label">
                    <span className="label-main">Current efficiency</span>
                    <Clock size={14} />
                  </div>
                  <div className="stat-value" style={{ marginTop: 4 }}>
                    {currentEfficiencyLabel}
                  </div>
                  <div className="tiny faint">
                    Estimated current task time:{' '}
                    {estimatedProductionSeconds(
                      baseSeconds,
                      currentZombie.efficiencyPercent,
                    )?.toFixed(1) ?? '—'}
                    s
                  </div>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>White skulls</th>
                      <th>Efficiency</th>
                      <th>Time versus player</th>
                      <th>Estimated time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[4, 8, 12, 16, 20, 26].map((whiteCount) => {
                      const efficiency = (Math.max(1, whiteCount) / 40) * 100
                      const time = estimatedProductionSeconds(baseSeconds, efficiency)
                      return (
                        <tr key={whiteCount}>
                          <td>{whiteCount}</td>
                          <td>{efficiency.toFixed(1)}%</td>
                          <td>{(100 / efficiency).toFixed(2)}×</td>
                          <td>{time?.toFixed(1)}s</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="field-help">
                Transport speed is not affected by efficiency. Do not spend injections just to
                improve a porter zombie.
              </p>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <SectionHeading
              kicker="Rules"
              title="What matters for zombies"
              hint="Useful when a corpse is bad for burial but excellent for work."
            />
            <div className="panel-body stack-sm">
              <ul className="assumption-list">
                <li>
                  Efficiency = <span className="mono">max(1, underlying white) / 40</span>. Each
                  white skull is worth 2.5 percentage points.
                </li>
                <li>
                  The game displays efficiency rounded to a whole percent, using half-even rounding
                  in the tested build.
                </li>
                <li>
                  Red skulls do not reduce work efficiency. They still lower a grave rating if the
                  zombie is later buried.
                </li>
                <li>
                  Freshness must be at least 90% at resurrection. It does not scale the efficiency
                  of a successfully resurrected zombie.
                </li>
                <li>
                  A 26-white corpse reaches 65%. This is the highest normal efficiency with Better
                  Save Soul enhancements.
                </li>
              </ul>
              <div className="notice warning">
                <AlertTriangle />
                <div>
                  Do not use burial decay filters here. A corpse with 20 whites at 50% freshness
                  still has 50% zombie efficiency, even though burial sees only 10 usable whites.
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Reference"
              title="Efficiency benchmarks"
              hint="Underlying white skulls."
            />
            <div className="panel-body">
              <div className="stat-grid">
                <Stat label="4 white" value="10%" hint="Early zombie." />
                <Stat label="12 white" value="30%" hint="Typical strong burial body." />
                <Stat label="16 white" value="40%" hint="Game of Crone target." />
                <Stat label="26 white" value="65%" hint="Better Save Soul endgame." />
              </div>
            </div>
          </section>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add zombie candidate"
        description="Enter the underlying white skulls and freshness you know. Red skulls do not belong in this calculation."
        footer={
          <>
            <button type="button" className="button ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="button" className="button primary" onClick={add}>
              <Plus /> Add candidate
            </button>
          </>
        }
      >
        <div className="stack-sm">
          <TextInput label="Name" value={name} onChange={setName} />
          <div className="quick-numbers">
            <NumberField
              label="Underlying white skulls"
              value={white}
              min={0}
              max={40}
              onChange={setWhite}
              suffix="white"
              help="Before freshness decay."
            />
            <NumberInput
              label="Freshness"
              value={freshness}
              min={0}
              max={100}
              suffix="%"
              onChange={setFreshness}
              help="Below 90% cannot be resurrected."
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="zombie-notes">
              <span className="label-main">Notes</span>
            </label>
            <textarea
              id="zombie-notes"
              className="textarea"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Workstation, existing enhancements, etc."
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
