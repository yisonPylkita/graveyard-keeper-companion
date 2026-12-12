import { useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Coins,
  Copy,
  Hammer,
  Info,
  Landmark,
  Pencil,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  TrendingUp,
  Wrench,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { SavedGrave, SavedGraveCorpse } from '../../state/types'
import type { DecorationConfiguration } from '../../domain/types'
import {
  computeGraveyardSummary,
  computeSavedGrave,
  graveyardRecommendations,
  hypotheticalGraveTotal,
} from '../../state/graveyard'
import { makeId } from '../../domain/utils'
import { DECORATIONS, isDecorationAvailable } from '../../data/decorations'
import { NON_GRAVE_PRESETS } from '../../data/graveyard'
import { maxDecorationForUnlocked } from '../../domain/graveyard'
import { calculateCorpseMetrics } from '../../domain/corpse'
import { estimateSermon, formatCopper, SERMON_PRAYERS } from '../../domain/sermon'
import type { SermonQuality } from '../../domain/types'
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
  Toggle,
} from '../../components/ui'

type SortKey =
  'rating' | 'potential' | 'red' | 'freshness' | 'replacement' | 'waste' | 'improvement'

function defaultDecorations(): DecorationConfiguration {
  return {
    headstoneId: 'gravestone',
    fenceId: 'stone-grave-fence',
    headstoneCondition: 100,
    fenceCondition: 100,
    priestessRing: false,
  }
}

function bestUnlockedDecorations(
  unlockedIds: string[],
  dlc: ReturnType<typeof useApp>['data']['settings']['dlc'],
): DecorationConfiguration {
  const available = DECORATIONS.filter(
    (decoration) => unlockedIds.includes(decoration.id) && isDecorationAvailable(decoration, dlc),
  )
  const headstone = available
    .filter((decoration) => decoration.type === 'headstone')
    .reduce<(typeof available)[number] | null>(
      (best, decoration) => (!best || decoration.rating > best.rating ? decoration : best),
      null,
    )
  const fence = available
    .filter((decoration) => decoration.type === 'fence')
    .reduce<(typeof available)[number] | null>(
      (best, decoration) => (!best || decoration.rating > best.rating ? decoration : best),
      null,
    )
  return {
    headstoneId: headstone?.id ?? '',
    fenceId: fence?.id ?? '',
    headstoneCondition: 100,
    fenceCondition: 100,
    priestessRing: false,
  }
}

interface GraveEditorProps {
  initial: SavedGrave
  onClose: () => void
  onSave: (grave: SavedGrave) => void
}

function GraveEditor({ initial, onClose, onSave }: GraveEditorProps) {
  const { data } = useApp()
  const settings = data.settings
  const [name, setName] = useState(initial.name)
  const [notes, setNotes] = useState(initial.notes)
  const [status, setStatus] = useState(initial.status)
  const [signedRed, setSignedRed] = useState(initial.corpse?.signedRed ?? 0)
  const [signedWhite, setSignedWhite] = useState(initial.corpse?.signedWhite ?? 0)
  const [freshness, setFreshness] = useState(initial.corpse?.freshness ?? 100)
  const [decorations, setDecorations] = useState<DecorationConfiguration>(initial.decorations)
  const maxUnlocked = maxDecorationForUnlocked(settings.unlockedDecorationIds, settings.dlc)

  const headstoneOptions = DECORATIONS.filter(
    (decoration) =>
      decoration.type === 'headstone' && isDecorationAvailable(decoration, settings.dlc),
  )
  const fenceOptions = DECORATIONS.filter(
    (decoration) => decoration.type === 'fence' && isDecorationAvailable(decoration, settings.dlc),
  )

  const draft: SavedGrave = {
    ...initial,
    name: name.trim() || initial.name,
    notes,
    status,
    corpse:
      status === 'buried'
        ? {
            signedRed,
            signedWhite,
            freshness,
            greenSkullsOverride: initial.corpse?.greenSkullsOverride ?? null,
          }
        : null,
    decorations,
  }
  const preview = computeSavedGrave(draft, settings)

  return (
    <Modal
      open
      onClose={onClose}
      title={initial.name === 'New grave' ? 'Add grave' : 'Edit grave'}
      description="Changes stay local and do not alter the game. Marked plots contribute 0; dug empty plots contribute −2."
      wide
      footer={
        <>
          <button type="button" className="button ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="button primary"
            disabled={!name.trim()}
            onClick={() => onSave(draft)}
          >
            Save grave
          </button>
        </>
      }
    >
      <div className="stack-sm">
        <div className="quick-numbers">
          <TextInput
            label="Name or plot ID"
            value={name}
            onChange={setName}
            placeholder="North row grave 3"
          />
          <div className="field">
            <label className="field-label" htmlFor="grave-status">
              <span className="label-main">Plot state</span>
            </label>
            <select
              id="grave-status"
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value as SavedGrave['status'])}
            >
              <option value="buried">Buried corpse</option>
              <option value="marked">Marked / not excavated</option>
              <option value="dugEmpty">Dug but empty</option>
            </select>
          </div>
        </div>

        {status === 'buried' ? (
          <>
            <div className="quick-numbers">
              <NumberField
                label="Signed red"
                value={signedRed}
                min={-20}
                max={40}
                onChange={setSignedRed}
                suffix="red"
              />
              <NumberField
                label="Signed white"
                value={signedWhite}
                min={-20}
                max={40}
                onChange={setSignedWhite}
                suffix="white"
              />
            </div>
            <NumberInput
              label="Freshness at burial"
              value={freshness}
              min={0}
              max={100}
              suffix="%"
              onChange={setFreshness}
            />
          </>
        ) : (
          <Notice tone="info">
            This plot contributes {status === 'dugEmpty' ? '−2' : '0'} grave rating until a corpse
            is buried. Decoration fields are preserved but ignored in the total.
          </Notice>
        )}

        <div className="quick-numbers">
          <div className="field">
            <label className="field-label" htmlFor="grave-headstone">
              <span className="label-main">Headstone</span>
            </label>
            <select
              id="grave-headstone"
              className="select"
              value={decorations.headstoneId}
              onChange={(event) =>
                setDecorations({ ...decorations, headstoneId: event.target.value })
              }
            >
              <option value="">None</option>
              {headstoneOptions.map((decoration) => (
                <option key={decoration.id} value={decoration.id}>
                  {decoration.name} (+{decoration.rating})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="grave-fence">
              <span className="label-main">Fence</span>
            </label>
            <select
              id="grave-fence"
              className="select"
              value={decorations.fenceId}
              onChange={(event) => setDecorations({ ...decorations, fenceId: event.target.value })}
            >
              <option value="">None</option>
              {fenceOptions.map((decoration) => (
                <option key={decoration.id} value={decoration.id}>
                  {decoration.name} (+{decoration.rating})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="quick-numbers">
          <NumberInput
            label="Headstone condition"
            value={decorations.headstoneCondition}
            min={0}
            max={100}
            suffix="%"
            onChange={(value) => setDecorations({ ...decorations, headstoneCondition: value })}
          />
          <NumberInput
            label="Fence condition"
            value={decorations.fenceCondition}
            min={0}
            max={100}
            suffix="%"
            onChange={(value) => setDecorations({ ...decorations, fenceCondition: value })}
          />
        </div>
        <Toggle
          checked={decorations.priestessRing}
          onChange={(checked) => setDecorations({ ...decorations, priestessRing: checked })}
          label="Priestess’ Ring on the body"
          description="Adds one optional decoration point."
        />

        <div className="field">
          <label className="field-label" htmlFor="grave-notes">
            <span className="label-main">Notes</span>
          </label>
          <textarea
            id="grave-notes"
            className="textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Optional: planned replacement, screenshot reference, etc."
          />
        </div>

        <div className="notice info">
          <Info />
          <div>
            Preview contribution: <strong>{preview.rating}</strong> · maximum with unlocked
            decorations: <strong>{preview.maxRating}</strong> (max {maxUnlocked} decoration).{' '}
            {preview.unusedDecoration > 0
              ? `${preview.unusedDecoration} decoration points would be wasted.`
              : 'No current decoration is wasted.'}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function GraveyardPlannerPage() {
  const {
    data,
    upsertGrave,
    duplicateGrave,
    deleteGrave,
    addNonGraveEntry,
    deleteNonGraveEntry,
    updateProgression,
  } = useApp()
  const settings = data.settings
  const summary = computeGraveyardSummary(data.savedGraves, data.nonGraveEntries, settings)
  const recommendations = graveyardRecommendations(summary)
  const [sortKey, setSortKey] = useState<SortKey>('replacement')
  const [editor, setEditor] = useState<SavedGrave | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [manualName, setManualName] = useState('')
  const [manualRating, setManualRating] = useState(0)
  const [comparisonGraveId, setComparisonGraveId] = useState('')
  const [compWhite, setCompWhite] = useState(26)
  const [compRed, setCompRed] = useState(0)
  const [compFreshness, setCompFreshness] = useState(100)
  const [compBestDecorations, setCompBestDecorations] = useState(true)
  const [prayerId, setPrayerId] = useState('donations')
  const [quality, setQuality] = useState<SermonQuality>('silver')

  const sortedComputations = [...summary.computations].sort((a, b) => {
    switch (sortKey) {
      case 'rating':
        return b.rating - a.rating
      case 'potential':
        return b.maxRating - a.maxRating
      case 'red':
        return b.displayedRed - a.displayedRed
      case 'freshness':
        return (a.grave.corpse?.freshness ?? 0) - (b.grave.corpse?.freshness ?? 0)
      case 'waste':
        return b.unusedDecoration - a.unusedDecoration
      case 'improvement':
        return b.upgradeGain - a.upgradeGain
      case 'replacement':
      default:
        return b.replacementGain - a.replacementGain || a.rating - b.rating
    }
  })

  const editorTemplate = (fromCalculator: boolean): SavedGrave => {
    const timestamp = new Date().toISOString()
    const metrics = calculateCorpseMetrics(data.calculator.prep.corpse)
    const corpse: SavedGraveCorpse = fromCalculator
      ? {
          signedRed: metrics.signedRed,
          signedWhite: metrics.signedWhite,
          freshness: metrics.freshness.freshness,
          greenSkullsOverride: data.calculator.prep.corpse.greenSkullsOverride,
        }
      : { signedRed: 0, signedWhite: 0, freshness: 100, greenSkullsOverride: null }
    return {
      id: makeId('grave'),
      name: 'New grave',
      notes: '',
      status: 'buried',
      corpse,
      decorations: fromCalculator ? { ...data.calculator.decorations } : defaultDecorations(),
      createdAt: timestamp,
      updatedAt: timestamp,
    }
  }

  const addCurrent = () => {
    setEditor(editorTemplate(true))
  }

  const comparisonGrave = data.savedGraves.find((grave) => grave.id === comparisonGraveId)
  let comparison: ReturnType<typeof computeSavedGrave> | null = null
  let comparisonTotal: ReturnType<typeof hypotheticalGraveTotal> | null = null
  if (comparisonGrave) {
    const decorations = compBestDecorations
      ? bestUnlockedDecorations(settings.unlockedDecorationIds, settings.dlc)
      : { ...comparisonGrave.decorations, headstoneCondition: 100, fenceCondition: 100 }
    const hypothetical: SavedGrave = {
      ...comparisonGrave,
      corpse: {
        signedRed: compRed,
        signedWhite: compWhite,
        freshness: compFreshness,
        greenSkullsOverride: null,
      },
      decorations,
    }
    comparison = computeSavedGrave(hypothetical, settings)
    comparisonTotal = hypotheticalGraveTotal(summary, comparisonGrave.id, comparison.rating)
  }

  const sermon = estimateSermon({
    graveyardRating: summary.totalRating,
    churchRating: settings.progression.churchRating,
    prayerId,
    quality,
    moneyBonusPercent: settings.progression.moneyBonusPercent,
    faithBonusPercent: settings.progression.faithBonusPercent,
  })

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Cemetery management</span>
          <h1>Graveyard Planner</h1>
          <p className="page-lead">
            Track every grave, spot wasted decoration, compare replacement candidates and see how
            each improvement changes the cemetery total and sermon income.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="gold">{summary.occupied} occupied</Badge>
            <span className="pill">
              <Landmark size={12} /> {summary.totalRating} total rating
            </span>
            <span className="pill">
              <AlertTriangle size={12} /> {summary.negativeCount} negative
            </span>
            <span className="pill">
              <WasteIcon /> {summary.totalWastedDecoration} wasted decoration
            </span>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="button secondary" onClick={addCurrent}>
            <Sparkles /> Add current corpse
          </button>
          <button
            type="button"
            className="button primary"
            onClick={() => setEditor(editorTemplate(false))}
          >
            <Plus /> Add grave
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

      <div className="layout planner-layout">
        <div className="stack">
          <section className="summary-hero">
            <span className="hero-label">Total graveyard rating</span>
            <span className="hero-value">{summary.totalRating}</span>
            <span className="hero-detail">
              {summary.graveTotal} from graves + {summary.nonGraveTotal} from other structures
            </span>
            <div className="row tiny faint" style={{ marginTop: 6 }}>
              <span>Average grave {summary.average.toFixed(1)}</span>
              <span className="footer-dot">·</span>
              <span>Best {summary.best}</span>
              <span className="footer-dot">·</span>
              <span>Worst {summary.worst}</span>
              <span className="footer-dot">·</span>
              <span>Perfect graves {summary.perfectCount}</span>
            </div>
          </section>

          <div className="stat-grid">
            <Stat
              label="Improvement potential"
              value={summary.improvementPotential}
              tone="gold"
              hint={`Using up to ${summary.maxUnlockedDecoration} decoration capacity.`}
            />
            <Stat
              label="Repair potential"
              value={summary.repairPotential}
              hint="From bringing damaged decorations to 100%."
            />
            <Stat
              label="Wasted decoration"
              value={summary.totalWastedDecoration}
              tone="red"
              hint="Decoration points the corpse cannot use."
            />
          </div>

          <section className="panel">
            <SectionHeading
              kicker="Saved plots"
              title="Graves"
              hint="Ratings use the current decoration condition and your unlocked decoration maximum."
              actions={
                <div className="field" style={{ minWidth: 170 }}>
                  <label className="field-label" htmlFor="grave-sort">
                    <span className="label-main">Sort</span>
                  </label>
                  <select
                    id="grave-sort"
                    className="select"
                    value={sortKey}
                    onChange={(event) => setSortKey(event.target.value as SortKey)}
                  >
                    <option value="replacement">Replacement priority</option>
                    <option value="rating">Current rating</option>
                    <option value="potential">White potential</option>
                    <option value="red">Red skulls</option>
                    <option value="freshness">Lowest freshness</option>
                    <option value="waste">Decoration waste</option>
                    <option value="improvement">Potential improvement</option>
                  </select>
                </div>
              }
            />
            <div className="panel-body flush">
              {data.savedGraves.length === 0 ? (
                <EmptyState
                  icon={<Landmark />}
                  title="No saved graves yet"
                  action={
                    <button type="button" className="button primary small" onClick={addCurrent}>
                      Add current calculator corpse
                    </button>
                  }
                >
                  Add graves here or save one from the Corpse Calculator. You can also add marked
                  and dug-empty plots.
                </EmptyState>
              ) : (
                <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
                  <table className="planner-table">
                    <thead>
                      <tr>
                        <th>Grave</th>
                        <th>Corpse</th>
                        <th>Decor</th>
                        <th>Rating</th>
                        <th>Max</th>
                        <th>Waste</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {sortedComputations.map((entry) => (
                        <tr
                          key={entry.grave.id}
                          className={
                            entry.isNegative
                              ? 'grave-row-negative'
                              : entry.isPerfect
                                ? 'grave-row-perfect'
                                : undefined
                          }
                        >
                          <td>
                            <div className="grave-name">
                              <strong>{entry.grave.name}</strong>
                              <span className="tiny faint">
                                {entry.grave.status === 'buried'
                                  ? 'Buried'
                                  : entry.grave.status === 'dugEmpty'
                                    ? 'Dug empty'
                                    : 'Marked'}
                              </span>
                            </div>
                          </td>
                          <td>
                            {entry.grave.status === 'buried' ? (
                              <span className="row tiny">
                                <span className="value-pill red">{entry.displayedRed}R</span>
                                <span className="value-pill white">{entry.usableWhite}W</span>
                                <span className="faint">
                                  {Math.round(entry.grave.corpse?.freshness ?? 0)}%
                                </span>
                              </span>
                            ) : (
                              <span className="tiny faint">—</span>
                            )}
                          </td>
                          <td>
                            {entry.grave.status === 'buried' ? (
                              <span className="tiny">
                                {entry.effectiveDecoration} pts
                                {entry.conditionLoss > 0 ? (
                                  <span className="negative"> · −{entry.conditionLoss}</span>
                                ) : null}
                              </span>
                            ) : (
                              <span className="tiny faint">—</span>
                            )}
                          </td>
                          <td>
                            <strong
                              className={
                                entry.rating < 0 ? 'negative' : entry.rating > 0 ? 'gold' : 'muted'
                              }
                            >
                              {entry.rating > 0 ? `+${entry.rating}` : entry.rating}
                            </strong>
                          </td>
                          <td>{entry.maxRating}</td>
                          <td>{entry.unusedDecoration > 0 ? entry.unusedDecoration : '—'}</td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="button icon small"
                                aria-label={`Edit ${entry.grave.name}`}
                                title="Edit"
                                onClick={() => setEditor(structuredClone(entry.grave))}
                              >
                                <Pencil />
                              </button>
                              <button
                                type="button"
                                className="button icon small ghost"
                                aria-label={`Duplicate ${entry.grave.name}`}
                                title="Duplicate"
                                onClick={() => {
                                  duplicateGrave(entry.grave.id)
                                  setNotice(`Duplicated “${entry.grave.name}”.`)
                                }}
                              >
                                <Copy />
                              </button>
                              <button
                                type="button"
                                className="button icon small danger"
                                aria-label={`Delete ${entry.grave.name}`}
                                title="Delete"
                                onClick={() => {
                                  if (window.confirm(`Delete “${entry.grave.name}”?`)) {
                                    deleteGrave(entry.grave.id)
                                    setNotice(`Deleted “${entry.grave.name}”.`)
                                  }
                                }}
                              >
                                <Trash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Priority queue"
              title="What to improve next"
              hint="Recommendations use current condition, unlocked decorations and corpse capacity."
            />
            <div className="panel-body stack-sm">
              {recommendations.length === 0 ? (
                <EmptyState icon={<Scale />} title="Nothing urgent">
                  All saved graves are stable. Add more plots or compare replacement candidates
                  below.
                </EmptyState>
              ) : (
                recommendations.map((recommendation) => (
                  <div
                    className={`recommendation ${recommendation.kind === 'negative' ? 'negative' : ''}`}
                    key={recommendation.id}
                  >
                    <span className="mark">
                      {recommendation.kind === 'repair' ? (
                        <Wrench />
                      ) : recommendation.kind === 'negative' ? (
                        <AlertTriangle />
                      ) : recommendation.kind === 'replace' ? (
                        <ArrowUpRight />
                      ) : (
                        <TrendingUp />
                      )}
                    </span>
                    <div className="recommendation-main">
                      <strong>{recommendation.title}</strong>
                      <p>{recommendation.detail}</p>
                    </div>
                    <span className="recommendation-gain">+{recommendation.gain}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="What-if"
              title="Compare a replacement"
              hint="Nothing is saved until you edit the grave deliberately."
            />
            <div className="panel-body stack-sm">
              {data.savedGraves.filter((grave) => grave.status === 'buried').length === 0 ? (
                <EmptyState icon={<Scale />} title="Add a buried grave first">
                  The comparison tool needs a buried plot to compare against.
                </EmptyState>
              ) : (
                <>
                  <div className="quick-numbers">
                    <div className="field">
                      <label className="field-label" htmlFor="compare-grave">
                        <span className="label-main">Existing grave</span>
                      </label>
                      <select
                        id="compare-grave"
                        className="select"
                        value={comparisonGraveId}
                        onChange={(event) => {
                          setComparisonGraveId(event.target.value)
                          const grave = data.savedGraves.find(
                            (candidate) => candidate.id === event.target.value,
                          )
                          if (grave?.corpse) {
                            setCompWhite(Math.max(0, grave.corpse.signedWhite))
                            setCompRed(Math.max(0, grave.corpse.signedRed))
                            setCompFreshness(grave.corpse.freshness)
                          }
                        }}
                      >
                        <option value="">Choose a grave…</option>
                        {data.savedGraves
                          .filter((grave) => grave.status === 'buried')
                          .map((grave) => (
                            <option key={grave.id} value={grave.id}>
                              {grave.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="quick-numbers">
                      <NumberField
                        label="Hypothetical white"
                        value={compWhite}
                        min={0}
                        max={40}
                        onChange={setCompWhite}
                        suffix="white"
                      />
                      <NumberField
                        label="Hypothetical red"
                        value={compRed}
                        min={0}
                        max={40}
                        onChange={setCompRed}
                        suffix="red"
                      />
                    </div>
                  </div>
                  <div className="quick-numbers">
                    <NumberInput
                      label="Hypothetical freshness"
                      value={compFreshness}
                      min={0}
                      max={100}
                      suffix="%"
                      onChange={setCompFreshness}
                    />
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <Toggle
                        checked={compBestDecorations}
                        onChange={setCompBestDecorations}
                        label="Use best unlocked decorations at 100%"
                        description="Otherwise repairs the selected grave’s existing decorations."
                      />
                    </div>
                  </div>
                  {comparison && comparisonTotal ? (
                    <>
                      <div className="compare-grid">
                        <div className="compare-box">
                          <div className="compare-label">Old contribution</div>
                          <div className="compare-value">{comparisonTotal.oldRating}</div>
                          <div className="compare-detail">{comparisonGrave?.name}</div>
                        </div>
                        <div className="compare-box">
                          <div className="compare-label">Hypothetical contribution</div>
                          <div className="compare-value">{comparison.rating}</div>
                          <div className="compare-detail">
                            {comparison.displayedRed}R / {comparison.usableWhite} usable ·{' '}
                            {comparison.effectiveDecoration} decoration
                          </div>
                        </div>
                      </div>
                      <Notice tone={comparisonTotal.delta >= 0 ? 'success' : 'danger'}>
                        New graveyard total: <strong>{comparisonTotal.newTotal}</strong> (
                        {comparisonTotal.delta >= 0 ? '+' : ''}
                        {comparisonTotal.delta} compared with {summary.totalRating}). This is a
                        preview only.
                      </Notice>
                    </>
                  ) : (
                    <p className="field-help">
                      Choose a grave to see the hypothetical grave contribution and new total.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <SectionHeading
              kicker="Church income"
              title="Sermon estimate"
              hint="Approximate, assuming a successful sermon. Base rate: 3 copper per graveyard rating."
            />
            <div className="panel-body stack-sm">
              <div className="quick-numbers">
                <div className="field">
                  <label className="field-label" htmlFor="prayer-select">
                    <span className="label-main">Prayer</span>
                  </label>
                  <select
                    id="prayer-select"
                    className="select"
                    value={prayerId}
                    onChange={(event) => setPrayerId(event.target.value)}
                  >
                    {SERMON_PRAYERS.map((prayer) => (
                      <option key={prayer.id} value={prayer.id}>
                        {prayer.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="prayer-quality">
                    <span className="label-main">Prayer quality</span>
                  </label>
                  <select
                    id="prayer-quality"
                    className="select"
                    value={quality}
                    onChange={(event) => setQuality(event.target.value as SermonQuality)}
                  >
                    <option value="copper">Copper</option>
                    <option value="silver">Silver</option>
                    <option value="gold">Gold</option>
                  </select>
                </div>
              </div>
              <div className="quick-numbers">
                <NumberField
                  label="Church rating"
                  value={settings.progression.churchRating}
                  min={0}
                  max={100}
                  onChange={(value) => updateProgression({ churchRating: value })}
                  suffix="quality"
                />
                <NumberField
                  label="Money bonus"
                  value={settings.progression.moneyBonusPercent}
                  min={-100}
                  max={500}
                  onChange={(value) => updateProgression({ moneyBonusPercent: value })}
                  suffix="%"
                />
              </div>
              <div className="compare-grid">
                <div className="compare-box">
                  <div className="compare-label">Base donation</div>
                  <div className="compare-value" style={{ fontSize: '1.35rem' }}>
                    {formatCopper(sermon.baseDonationCopper)}
                  </div>
                  <div className="compare-detail">Before prayer and perk bonuses.</div>
                </div>
                <div className="compare-box">
                  <div className="compare-label">Estimated donation</div>
                  <div className="compare-value" style={{ fontSize: '1.35rem' }}>
                    {formatCopper(sermon.estimatedDonationCopper)}
                  </div>
                  <div className="compare-detail">
                    ×{sermon.moneyMultiplier.toFixed(2)} money multiplier.
                  </div>
                </div>
              </div>
              <div className="row-between tiny">
                <span className="faint">
                  Estimated faith:{' '}
                  <strong className="muted">{sermon.estimatedFaith.toFixed(1)}</strong>
                </span>
                <span className={sermon.successLikely ? 'positive' : 'negative'}>
                  {sermon.successLikely ? 'Success likely' : 'Below prayer requirement'}
                </span>
              </div>
              {!sermon.successLikely ? (
                <Notice tone="warning">
                  This prayer requires church quality {sermon.requiredChurchRating} for a guaranteed
                  success. The estimate still assumes success; failure mechanics are not modelled.
                </Notice>
              ) : null}
              <div className="notice info">
                <Coins />
                <div>
                  +10 graveyard rating is worth roughly 30 copper in base donations. Expensive
                  decorations can cost far more than the extra sermon income.
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Non-grave score"
              title="Other cemetery contributions"
              hint="Paths, lawns, structures, perimeter and empty plots."
            />
            <div className="panel-body stack-sm">
              <div className="row" style={{ gap: 6 }}>
                {NON_GRAVE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="button small"
                    title={preset.note}
                    onClick={() => {
                      addNonGraveEntry(preset.name, preset.rating)
                      setNotice(
                        `Added ${preset.name} (${preset.rating > 0 ? '+' : ''}${preset.rating}).`,
                      )
                    }}
                  >
                    {preset.name} {preset.rating > 0 ? `+${preset.rating}` : preset.rating}
                  </button>
                ))}
              </div>
              <div className="quick-numbers">
                <TextInput
                  label="Custom contribution"
                  value={manualName}
                  onChange={setManualName}
                  placeholder="e.g. Extra prayer station"
                />
                <NumberField
                  label="Rating"
                  value={manualRating}
                  min={-50}
                  max={100}
                  onChange={setManualRating}
                  suffix="pts"
                />
              </div>
              <button
                type="button"
                className="button small secondary"
                disabled={!manualName.trim()}
                onClick={() => {
                  addNonGraveEntry(manualName, manualRating)
                  setManualName('')
                  setManualRating(0)
                }}
              >
                <Plus /> Add custom contribution
              </button>
              {data.nonGraveEntries.length === 0 ? (
                <p className="field-help">
                  No non-grave contributions recorded. The cemetery total above currently contains
                  only saved graves.
                </p>
              ) : (
                <div className="mini-list">
                  {data.nonGraveEntries.map((entry) => (
                    <div className="mini-list-row" key={entry.id}>
                      <span>
                        <strong>{entry.name}</strong>
                      </span>
                      <span className="row" style={{ gap: 8 }}>
                        <strong>{entry.rating > 0 ? `+${entry.rating}` : entry.rating}</strong>
                        <button
                          type="button"
                          className="button icon small ghost"
                          aria-label={`Delete ${entry.name}`}
                          onClick={() => deleteNonGraveEntry(entry.id)}
                        >
                          <Trash2 />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="field-help">
                A dug empty grave is −2. A marked, unexcavated site is 0. Stone perimeter is 20
                total, not +20 on top of the wooden 10.
              </p>
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Quick reference"
              title="Planner priorities"
              hint="These are heuristics, not game rules."
            />
            <div className="panel-body">
              <ul className="assumption-list">
                <li>Fix negative graves first; they drag the total down every sermon.</li>
                <li>
                  Repair missing decoration condition before buying stronger pieces, unless the
                  corpse is the limiting factor.
                </li>
                <li>
                  If decoration is already wasted, upgrade the corpse before adding more stone.
                </li>
                <li>
                  A high white corpse can be worth more as a zombie than as a mediocre burial.
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      {editor ? (
        <GraveEditor
          key={editor.id}
          initial={editor}
          onClose={() => setEditor(null)}
          onSave={(grave) => {
            upsertGrave(grave)
            setEditor(null)
            setNotice(`Saved “${grave.name}”.`)
          }}
        />
      ) : null}
    </div>
  )
}

function WasteIcon() {
  return <Hammer size={12} />
}
