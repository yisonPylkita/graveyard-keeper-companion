import { useState } from 'react'
import {
  ArrowDownToLine,
  ArrowRight,
  Brain,
  Check,
  FlaskConical,
  Info,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { CalculatorSession, WorkshopSession } from '../../state/types'
import { ALL_FAMILIES, PART_BY_FAMILY, STANDARD_FAMILIES } from '../../data/parts'
import type { Organ, OrganFamily } from '../../domain/types'
import { calculateCorpseMetrics, clonePreparation } from '../../domain/corpse'
import { calculateZombieMetrics } from '../../domain/zombies'
import {
  enhancementEligibility,
  enhancementStepCost,
  enhancementTotalCost,
} from '../../domain/enhancement'
import { formatSigned } from '../../domain/utils'
import { suggestBestInventoryAssembly } from '../../state/sessions'
import { PRESET_BY_ID } from '../../state/presets'
import {
  Badge,
  EmptyState,
  Modal,
  Notice,
  NumberField,
  SectionHeading,
  Stat,
  Toggle,
} from '../../components/ui'
import { SkullRow } from '../../components/SkullRow'
import { SkullIcon } from '../../components/SkullIcon'

function findOrgan(workshop: WorkshopSession, organId: string | null): Organ | null {
  if (!organId) return null
  return (
    workshop.inventory.find((organ) => organ.id === organId) ??
    workshop.prep.tray.find((organ) => organ.id === organId) ??
    null
  )
}

export function OrganWorkshopPage() {
  const {
    data,
    workshopAddOrgan,
    workshopDeleteOrgan,
    workshopMoveToTray,
    workshopStoreTrayOrgan,
    workshopInsertOrgan,
    workshopExtractOrgan,
    workshopEnhance,
    workshopUndo,
    workshopRedo,
    workshopSelect,
    workshopLoadCalculator,
    workshopLoadPreset,
    workshopClear,
    workshopSetFreshness,
    workshopBuildFromOrganIds,
    setCalculatorSession,
    setDlc,
  } = useApp()
  const workshop = data.workshop
  const metrics = calculateCorpseMetrics(workshop.prep.corpse)
  const zombie = calculateZombieMetrics(workshop.prep.corpse)
  const hasBody = ALL_FAMILIES.some((family) => Boolean(workshop.prep.corpse.parts[family]))
  const unresolved = workshop.prep.corpse.unresolved
  const hasUnresolved = unresolved.red !== 0 || unresolved.white !== 0
  const selected = findOrgan(workshop, workshop.selectedOrganId)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [filterFamily, setFilterFamily] = useState<'all' | OrganFamily>('all')
  const [sortMode, setSortMode] = useState<'white' | 'red' | 'family'>('white')
  const [search, setSearch] = useState('')
  const [addFamily, setAddFamily] = useState<OrganFamily>('blood')
  const [addRed, setAddRed] = useState(0)
  const [addWhite, setAddWhite] = useState(0)
  const [addDark, setAddDark] = useState(false)
  const [suggestion, setSuggestion] = useState<Organ[] | null>(null)

  const report = (result: { ok: boolean; error: string | null }, success: string) => {
    if (result.ok) {
      setError(null)
      setNotice(success)
    } else {
      setError(result.error)
      setNotice(null)
    }
  }

  const inventoryFiltered = workshop.inventory
    .filter((organ) => filterFamily === 'all' || organ.family === filterFamily)
    .filter((organ) => {
      if (!search.trim()) return true
      return PART_BY_FAMILY[organ.family].name.toLowerCase().includes(search.trim().toLowerCase())
    })
    .sort((a, b) => {
      if (sortMode === 'family') return a.family.localeCompare(b.family)
      if (sortMode === 'red') return a.red - b.red || b.white - a.white
      return b.white - a.white || a.red - b.red
    })

  const availableForFamily = (family: OrganFamily): Organ[] => [
    ...workshop.inventory.filter((organ) => organ.family === family),
    ...workshop.prep.tray.filter((organ) => organ.family === family),
  ]

  const addOrgan = () => {
    workshopAddOrgan({ family: addFamily, red: addRed, white: addWhite, dark: addDark })
    setNotice(`Added ${PART_BY_FAMILY[addFamily].name.toLowerCase()} to storage.`)
    setAddRed(0)
    setAddWhite(0)
    setAddDark(false)
  }

  const copyToCalculator = () => {
    const session: CalculatorSession = {
      ...data.calculator,
      baseline: {
        signedRed: metrics.signedRed,
        signedWhite: metrics.signedWhite,
        freshness: metrics.freshness.freshness,
        greenSkullsOverride: workshop.prep.corpse.greenSkullsOverride,
        appliedInjections: [...workshop.prep.corpse.injections],
        surgicalMistakes: workshop.prep.corpse.surgicalMistakes,
        presentStandardFamilies: STANDARD_FAMILIES.filter((family) =>
          Boolean(workshop.prep.corpse.parts[family]),
        ),
      },
      prep: clonePreparation(workshop.prep),
      history: [clonePreparation(workshop.prep)],
      historyIndex: 0,
      log: [],
      mode: 'advanced',
      presetId: null,
      name: workshop.name,
      notes: 'Loaded from Organ Workshop.',
    }
    setCalculatorSession(session)
    setNotice('Copied the exact assembly to the Corpse Calculator.')
  }

  const suggest = () => {
    if (workshop.inventory.length === 0) {
      setError('Add organs to storage before asking for an assembly.')
      return
    }
    const result = suggestBestInventoryAssembly(workshop.inventory)
    setSuggestion(result.organs)
    setError(null)
  }

  const buildSuggestion = () => {
    if (!suggestion) return
    workshopBuildFromOrganIds(suggestion.map((organ) => organ.id))
    setSuggestion(null)
    setNotice('Built a heuristic assembly from stored organs.')
  }

  const selectedInTray = selected
    ? workshop.prep.tray.some((organ) => organ.id === selected.id)
    : false
  const bss = data.settings.dlc.betterSaveSoul
  const whiteEligibility = selected ? enhancementEligibility(selected, 'white', bss) : null
  const redEligibility = selected ? enhancementEligibility(selected, 'red', bss) : null

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Advanced corpse management</span>
          <h1>Organ Workshop</h1>
          <p className="page-lead">
            Inspect every body part, move spare organs between storage and the preparation tray, and
            spend Sin Shards only where they change the outcome.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="gold">Better Save Soul mechanics</Badge>
            <span className="pill">
              <Brain size={12} />{' '}
              {ALL_FAMILIES.filter((family) => workshop.prep.corpse.parts[family]).length} parts in
              body
            </span>
            <span className="pill">
              <Sparkles size={12} /> {workshop.prep.resources.sinShards} Sin Shards
            </span>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="button" onClick={workshopLoadCalculator}>
            <ArrowDownToLine /> Load calculator corpse
          </button>
          <button type="button" className="button secondary" onClick={copyToCalculator}>
            <ArrowRight /> Copy to calculator
          </button>
        </div>
      </header>

      {error ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone="danger" onDismiss={() => setError(null)}>
            {error}
          </Notice>
        </div>
      ) : null}
      {notice ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone="success" onDismiss={() => setNotice(null)}>
            {notice}
            <a href="#/calculator" style={{ marginLeft: 8 }}>
              Open calculator
            </a>
          </Notice>
        </div>
      ) : null}

      <div className="layout workshop-layout">
        <div className="stack">
          <section className="panel accent">
            <div className="panel-header">
              <div>
                <span className="panel-kicker">Assembly</span>
                <h2 className="panel-title">{workshop.name}</h2>
                <p className="panel-hint">
                  {metrics.displayedRed} red · {metrics.totalWhite} white ·{' '}
                  {Math.round(metrics.freshness.freshness)}% fresh
                </p>
              </div>
              <div className="workshop-head-actions">
                <button
                  type="button"
                  className="button icon small"
                  onClick={workshopUndo}
                  disabled={workshop.historyIndex <= 0}
                  aria-label="Undo workshop action"
                  title="Undo"
                >
                  <Undo2 />
                </button>
                <button
                  type="button"
                  className="button icon small"
                  onClick={workshopRedo}
                  disabled={workshop.historyIndex >= workshop.history.length - 1}
                  aria-label="Redo workshop action"
                  title="Redo"
                >
                  <Redo2 />
                </button>
                <button
                  type="button"
                  className="button icon small"
                  onClick={workshopClear}
                  aria-label="Clear assembly"
                  title="Clear assembly"
                >
                  <RotateCcw />
                </button>
              </div>
            </div>
            <div className="panel-body stack-sm">
              <SkullRow
                red={metrics.displayedRed}
                white={metrics.totalWhite}
                green={metrics.freshness.greenSkulls}
                title="Workshop corpse"
              />
              {hasUnresolved ? (
                <Notice tone="info">
                  This assembly retains an unresolved quick-mode contribution of{' '}
                  {formatSigned(unresolved.red)} red / {formatSigned(unresolved.white)} white for
                  the aggregated important organs. Add exact heart, brain and intestine values or
                  use Clear assembly to avoid double-counting them.
                </Notice>
              ) : null}
              <div className="stat-grid">
                <Stat
                  label="Usable white"
                  value={metrics.freshness.usableWhite}
                  tone="ivory"
                  hint={`${metrics.totalWhite} total potential.`}
                />
                <Stat
                  label="Zombie"
                  value={hasBody ? `${zombie.efficiencyPercent.toFixed(1)}%` : '—'}
                  tone="positive"
                  hint={
                    hasBody
                      ? zombie.resurrectionEligible
                        ? 'Resurrectable at current freshness.'
                        : 'Below 90% fresh.'
                      : 'No body assembled yet.'
                  }
                />
                <Stat
                  label="Signed balance"
                  value={`${formatSigned(metrics.signedRed)}R / ${formatSigned(metrics.signedWhite)}W`}
                  hint="Internal values include hidden negatives."
                />
              </div>

              <div className="row" style={{ gap: 12 }}>
                <div style={{ flex: '0 0 130px' }}>
                  <NumberField
                    label="Freshness"
                    value={workshop.prep.corpse.freshness}
                    min={0}
                    max={100}
                    step={1}
                    suffix="%"
                    onChange={(value) => workshopSetFreshness(value)}
                  />
                </div>
                <div className="small muted" style={{ flex: 1 }}>
                  Freshness affects burial whites and resurrection, not zombie work efficiency.
                  Green/lost burial whites: <strong>{metrics.freshness.greenSkulls}</strong>.
                </div>
              </div>

              <div className="part-grid">
                {ALL_FAMILIES.map((family) => {
                  const part = workshop.prep.corpse.parts[family]
                  const candidates = availableForFamily(family)
                  return (
                    <div className={`part-slot ${part ? 'present' : 'empty'}`} key={family}>
                      <div className="part-slot-head">
                        <strong>{PART_BY_FAMILY[family].name}</strong>
                        {part?.dark ? <Badge tone="red">dark</Badge> : null}
                      </div>
                      {part ? (
                        <>
                          <div className="part-values">
                            <span>
                              <SkullIcon variant="red" size={12} />
                              {formatSigned(part.red)}
                            </span>
                            <span>
                              <SkullIcon variant="white" size={12} />
                              {formatSigned(part.white)}
                            </span>
                            {part.white >= 3 || part.red >= 3 ? (
                              <Badge tone="gold">enhanced</Badge>
                            ) : null}
                          </div>
                          <div className="tiny faint">
                            Contribution inside the body. Removing subtracts it.
                          </div>
                          <div className="part-slot-actions">
                            <button
                              type="button"
                              className="button small"
                              onClick={() =>
                                report(
                                  workshopExtractOrgan(family),
                                  `Removed ${PART_BY_FAMILY[family].name.toLowerCase()} to the tray.`,
                                )
                              }
                            >
                              Extract to tray
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="tiny faint">
                            Empty slot. Insert an exact organ from storage or the tray.
                          </div>
                          <div className="part-slot-actions">
                            {candidates.length > 0 ? (
                              <select
                                className="select"
                                defaultValue=""
                                aria-label={`Insert ${PART_BY_FAMILY[family].name.toLowerCase()}`}
                                onChange={(event) => {
                                  if (!event.target.value) return
                                  report(
                                    workshopInsertOrgan(event.target.value),
                                    `Inserted ${PART_BY_FAMILY[family].name.toLowerCase()}.`,
                                  )
                                  event.currentTarget.value = ''
                                }}
                              >
                                <option value="">Insert organ…</option>
                                {candidates.map((organ) => (
                                  <option key={organ.id} value={organ.id}>
                                    {formatSigned(organ.red)}R / {formatSigned(organ.white)}W
                                    {organ.dark ? ' · dark' : ''}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="tiny faint">No matching organ in storage.</span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="subpanel">
                <div className="row-between" style={{ marginBottom: 7 }}>
                  <span className="field-label" style={{ margin: 0 }}>
                    <span className="label-main">Preparation tray</span>
                  </span>
                  <Badge>{workshop.prep.tray.length} organs</Badge>
                </div>
                {workshop.prep.tray.length === 0 ? (
                  <span className="tiny faint">Extract a part to inspect or enhance it here.</span>
                ) : (
                  <div className="tray">
                    {workshop.prep.tray.map((organ) => (
                      <span className="tray-chip" key={organ.id}>
                        <button
                          type="button"
                          className="button ghost small"
                          onClick={() => workshopSelect(organ.id)}
                          style={{ minHeight: 22, padding: '1px 4px' }}
                        >
                          <strong>{PART_BY_FAMILY[organ.family].name}</strong>
                        </button>
                        <span>
                          {formatSigned(organ.red)}R/{formatSigned(organ.white)}W
                        </span>
                        <button
                          type="button"
                          className="button small"
                          onClick={() =>
                            report(workshopInsertOrgan(organ.id), 'Inserted tray organ.')
                          }
                        >
                          Insert
                        </button>
                        <button
                          type="button"
                          className="button small ghost"
                          onClick={() => workshopStoreTrayOrgan(organ.id)}
                          title="Move to storage"
                          aria-label="Move to storage"
                        >
                          <ArrowDownToLine size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="button-row">
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    const preset = PRESET_BY_ID['perfect-26']
                    if (preset) {
                      if (!data.settings.dlc.betterSaveSoul) {
                        setDlc('betterSaveSoul', true)
                      }
                      workshopLoadPreset(preset)
                      setNotice('Loaded the 26-skull assembly preset.')
                    }
                  }}
                >
                  <Sparkles /> Load 26-skull assembly
                </button>
                <button type="button" className="button ghost" onClick={workshopClear}>
                  Clear assembly
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <SectionHeading
              kicker="Spare parts"
              title="Organ inventory"
              hint={`${workshop.inventory.length} stored organs. Each organ has one identity and can only be in one place.`}
              actions={
                <button type="button" className="button secondary small" onClick={suggest}>
                  <Wand2 /> Find best corpse
                </button>
              }
            />
            <div className="panel-body stack-sm">
              <div className="quick-numbers">
                <div className="field">
                  <label className="field-label" htmlFor="organ-family">
                    <span className="label-main">Family</span>
                  </label>
                  <select
                    id="organ-family"
                    className="select"
                    value={addFamily}
                    onChange={(event) => setAddFamily(event.target.value as OrganFamily)}
                  >
                    {ALL_FAMILIES.map((family) => (
                      <option key={family} value={family}>
                        {PART_BY_FAMILY[family].name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="quick-numbers" style={{ gap: 8 }}>
                  <NumberField label="Red" value={addRed} min={-5} max={10} onChange={setAddRed} />
                  <NumberField
                    label="White"
                    value={addWhite}
                    min={-5}
                    max={10}
                    onChange={setAddWhite}
                  />
                </div>
              </div>
              <div className="row-between">
                <Toggle
                  checked={addDark}
                  onChange={setAddDark}
                  label="Dark organ"
                  description="Dark organs cannot be enhanced."
                />
                <button type="button" className="button small" onClick={addOrgan}>
                  <Plus /> Add to storage
                </button>
              </div>
              <p className="field-help">
                Enter the signed values shown with the Cultist perk. A standard dark organ is
                usually +4 red / +1 white; variants should be entered exactly as inspected.
                {!data.settings.progression.hasCultist
                  ? ' The Cultist perk is not marked as unlocked in Settings; the game will hide these values until you earn it, but you can still record inspected organs here.'
                  : ''}
              </p>

              <div className="row" style={{ gap: 7 }}>
                <select
                  className="select"
                  value={filterFamily}
                  onChange={(event) => setFilterFamily(event.target.value as 'all' | OrganFamily)}
                  aria-label="Filter organ family"
                  style={{ flex: '1 1 120px' }}
                >
                  <option value="all">All families</option>
                  {ALL_FAMILIES.map((family) => (
                    <option key={family} value={family}>
                      {PART_BY_FAMILY[family].name}
                    </option>
                  ))}
                </select>
                <select
                  className="select"
                  value={sortMode}
                  onChange={(event) =>
                    setSortMode(event.target.value as 'white' | 'red' | 'family')
                  }
                  aria-label="Sort organs"
                  style={{ flex: '1 1 120px' }}
                >
                  <option value="white">Best white first</option>
                  <option value="red">Lowest red first</option>
                  <option value="family">Family</option>
                </select>
                <div className="input-group" style={{ flex: '1 1 130px' }}>
                  <input
                    className="input"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search"
                    aria-label="Search organs"
                  />
                  <Search size={15} style={{ alignSelf: 'center', color: 'var(--faint)' }} />
                </div>
              </div>

              {inventoryFiltered.length === 0 ? (
                <EmptyState icon={<Brain />} title="No matching organs">
                  Add an organ above or load an assembly from the calculator. Nothing is invented
                  for you.
                </EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="organ-table">
                    <thead>
                      <tr>
                        <th>Organ</th>
                        <th>Red</th>
                        <th>White</th>
                        <th>Flags</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryFiltered.map((organ) => (
                        <tr
                          key={organ.id}
                          className={workshop.selectedOrganId === organ.id ? 'selected-row' : ''}
                        >
                          <td>
                            <button
                              type="button"
                              className="button ghost small"
                              onClick={() => workshopSelect(organ.id)}
                              style={{ padding: 0, minHeight: 24 }}
                            >
                              <span className="organ-cell">
                                <SkullIcon
                                  variant={organ.white >= organ.red ? 'white' : 'red'}
                                  size={15}
                                />
                                <span>
                                  <strong>{PART_BY_FAMILY[organ.family].name}</strong>
                                  <small> select</small>
                                </span>
                              </span>
                            </button>
                          </td>
                          <td>
                            <span className="value-pill red">{formatSigned(organ.red)}</span>
                          </td>
                          <td>
                            <span className="value-pill white">{formatSigned(organ.white)}</span>
                          </td>
                          <td>
                            {organ.dark ? <Badge tone="red">dark</Badge> : null}
                            {organ.white >= 3 || organ.red >= 3 ? (
                              <Badge tone="gold">enhanced</Badge>
                            ) : null}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="button small"
                                onClick={() => workshopMoveToTray(organ.id)}
                                title="Move to tray"
                              >
                                Tray
                              </button>
                              <button
                                type="button"
                                className="button small"
                                onClick={() =>
                                  report(
                                    workshopInsertOrgan(organ.id),
                                    `Inserted ${PART_BY_FAMILY[organ.family].name.toLowerCase()}.`,
                                  )
                                }
                                title="Insert into assembly"
                              >
                                Insert
                              </button>
                              <button
                                type="button"
                                className="button icon small danger"
                                onClick={() => workshopDeleteOrgan(organ.id)}
                                title="Delete from storage"
                                aria-label="Delete organ"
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
              kicker="Better Save Soul"
              title="Enhance an extracted organ"
              hint="Enhancement caps each colour at +3. Costs follow max(0, current value) + 2."
            />
            <div className="panel-body stack-sm">
              {!bss ? (
                <Notice tone="warning">
                  Better Save Soul is disabled. Enable it in Settings to use Sin Shard enhancement.
                </Notice>
              ) : null}
              {!selected ? (
                <EmptyState icon={<FlaskConical />} title="Select a tray or stored organ">
                  Click an organ name in the inventory or tray. Organs must be on the tray before
                  they can be enhanced.
                </EmptyState>
              ) : (
                <div className="enhance-card">
                  <div className="row-between">
                    <div>
                      <h3>
                        {PART_BY_FAMILY[selected.family].name}
                        {selected.dark ? ' · dark' : ''}
                      </h3>
                      <div className="part-values">
                        <span>
                          <SkullIcon variant="red" size={12} /> {formatSigned(selected.red)}
                        </span>
                        <span>
                          <SkullIcon variant="white" size={12} /> {formatSigned(selected.white)}
                        </span>
                      </div>
                    </div>
                    {!selectedInTray ? (
                      <button
                        type="button"
                        className="button small"
                        onClick={() => workshopMoveToTray(selected.id)}
                      >
                        Move to tray
                      </button>
                    ) : (
                      <Badge tone="green">on tray</Badge>
                    )}
                  </div>
                  <div className="enhance-grid">
                    {(['white', 'red'] as const).map((colour) => {
                      const eligibility = colour === 'white' ? whiteEligibility : redEligibility
                      const value = colour === 'white' ? selected.white : selected.red
                      const target = Math.min(3, value + 1)
                      const canStep =
                        selectedInTray && bss && Boolean(eligibility?.eligible) && value < 3
                      return (
                        <div className="enhance-option" key={colour}>
                          <strong>
                            {colour === 'white' ? 'White' : 'Red'} {formatSigned(value)} →{' '}
                            {formatSigned(target)}
                          </strong>
                          <span>
                            {value >= 3
                              ? 'At the +3 cap.'
                              : (eligibility?.reason ??
                                `+${Math.min(3, value + 1)} costs ${enhancementStepCost(value)} now; ${enhancementTotalCost(value, 3)} to reach +3.`)}
                          </span>
                          <button
                            type="button"
                            className="button small"
                            disabled={!canStep}
                            onClick={() =>
                              report(
                                workshopEnhance(selected.id, colour, target),
                                `Enhanced ${colour} to ${formatSigned(target)}.`,
                              )
                            }
                          >
                            <Sparkles /> Enhance +1
                          </button>
                        </div>
                      )
                    })}
                  </div>
                  <div className="row-between tiny faint" style={{ marginTop: 8 }}>
                    <span>Simulation Sin Shards: {workshop.prep.resources.sinShards}</span>
                    <span>
                      Tray-only enhancement reflects the game’s extract → enhance → insert flow.
                    </span>
                  </div>
                </div>
              )}
              <p className="field-help">
                Skull, bone, dark organs and surgical mistakes cannot be enhanced. A negative
                current value is treated as 0 for each step cost.
              </p>
            </div>
          </section>

          <section className="panel">
            <SectionHeading
              kicker="Useful references"
              title="Why keep an organ?"
              hint="The workshop never assumes a value for an uninspected important organ."
            />
            <div className="panel-body">
              <ul className="assumption-list">
                <li>
                  Standard blood and fat usually improve both red and white totals when removed.
                </li>
                <li>
                  Negative-red important organs are valuable because they enable a better final
                  balance without spending decoration points.
                </li>
                <li>
                  A part showing +3 white can be worth preserving even if it also adds red; the
                  corpse’s final use decides.
                </li>
                <li>
                  Dark organs are not automatically bad: +4 red is a cost, but +1 white and the
                  ability to enable Gold can matter.
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      <Modal
        open={suggestion !== null}
        onClose={() => setSuggestion(null)}
        title="Best available assembly (heuristic)"
        description="One best organ per family from storage. This is not an exhaustive search."
        footer={
          <>
            <button type="button" className="button ghost" onClick={() => setSuggestion(null)}>
              Cancel
            </button>
            <button type="button" className="button primary" onClick={buildSuggestion}>
              <Check /> Build this assembly
            </button>
          </>
        }
      >
        {suggestion ? (
          <div className="stack-sm">
            <div className="suggestion-list">
              {suggestion.map((organ) => (
                <div className="suggestion-row" key={organ.id}>
                  <span>
                    <strong>{PART_BY_FAMILY[organ.family].name}</strong>{' '}
                    {organ.dark ? '· dark' : ''}
                  </span>
                  <span>
                    {formatSigned(organ.red)}R / {formatSigned(organ.white)}W
                  </span>
                </div>
              ))}
            </div>
            <div className="notice info">
              <Info />
              <div>
                Builds only from the listed organs and leaves the rest in storage. It does not spend
                Sin Shards or invent missing families. Use the optimizer in the calculator for the
                final injection plan.
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
