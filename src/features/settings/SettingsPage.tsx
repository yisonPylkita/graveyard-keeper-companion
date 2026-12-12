import { useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Check,
  Download,
  Info,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Upload,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import { DEFAULT_INJECTION_STOCK, INJECTIONS, type InjectionDefinition } from '../../data/parts'
import { DECORATIONS, isDecorationAvailable, DLC_DECORATION_MAXIMA } from '../../data/decorations'
import { maxDecorationForUnlocked } from '../../domain/graveyard'
import { formatSigned } from '../../domain/utils'
import type { InjectionId } from '../../domain/types'
import { Badge, Modal, Notice, NumberField, SectionHeading, Toggle } from '../../components/ui'

const DLC_INFO: Array<{
  id: keyof ReturnType<typeof useApp>['data']['settings']['dlc']
  name: string
  description: string
}> = [
  {
    id: 'breakingDead',
    name: 'Breaking Dead',
    description:
      'Zombies and resurrection tables. Usually included by default in current editions; disable for an old base-only install.',
  },
  {
    id: 'strangerSins',
    name: 'Stranger Sins',
    description:
      'Tavern and story content. It does not change the core corpse formulas, but it is tracked for completeness.',
  },
  {
    id: 'gameOfCrone',
    name: 'Game of Crone',
    description:
      'Advanced gravestones and fences, raising the meaningful decoration cap to 16 before Better Save Soul.',
  },
  {
    id: 'betterSaveSoul',
    name: 'Better Save Soul',
    description:
      'Sin Shards, the Organ Workbench and +3 organ enhancement. Enables the 26-white endgame and 26 decoration capacity.',
  },
]

function defaultStock(): Record<InjectionId, number> {
  return { ...DEFAULT_INJECTION_STOCK }
}

export function SettingsPage() {
  const {
    data,
    saveStatus,
    setDlc,
    toggleDecorationUnlock,
    setAllDecorationsUnlocked,
    updateDefaultResources,
    applyDefaultResources,
    updateCostWeights,
    updateDisplay,
    updateProgression,
    updateOptimizer,
    calculatorResetStock,
    exportData,
    importData,
    resetAll,
  } = useApp()
  const settings = data.settings
  const [stock, setStock] = useState<Record<InjectionId, number>>({
    ...settings.defaultResources.injections,
  })
  const [shards, setShards] = useState(settings.defaultResources.sinShards)
  const [notice, setNotice] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importText, setImportText] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const maxUnlocked = maxDecorationForUnlocked(settings.unlockedDecorationIds, settings.dlc)

  const download = () => {
    const blob = new Blob([exportData()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `graveyard-keeper-companion-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('Backup downloaded as JSON.')
  }

  const importJson = (text: string) => {
    setImportError(null)
    const result = importData(text)
    if (!result.ok) {
      setImportError(result.error)
      return
    }
    setNotice('Backup imported. Reloading the app with imported data…')
    window.setTimeout(() => window.location.reload(), 500)
  }

  const saveStock = () => {
    updateDefaultResources({ injections: stock, sinShards: shards })
    setNotice('Simulation stock defaults saved. They apply to new sessions.')
  }

  const saveAndApplyStock = () => {
    updateDefaultResources({ injections: stock, sinShards: shards })
    applyDefaultResources()
    setNotice('Simulation stock updated and applied to the calculator and workshop.')
  }

  const updateInjectionWeight = (id: InjectionId, value: number) => {
    updateCostWeights({
      ...settings.costWeights,
      injections: { ...settings.costWeights.injections, [id]: value },
    })
  }

  const unlockedDecorations = DECORATIONS.filter((decoration) =>
    isDecorationAvailable(decoration, settings.dlc),
  )
  const groupedDecorations = new Map<string, typeof DECORATIONS>()
  for (const decoration of unlockedDecorations) {
    const key = decoration.technology
    const list = groupedDecorations.get(key) ?? []
    list.push(decoration)
    groupedDecorations.set(key, list)
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Local preferences</span>
          <h1>Settings</h1>
          <p className="page-lead">
            Set which DLCs and technologies you own, the stock available for simulations, display
            preferences, and your local backup. Nothing here is sent to a server.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="gold">Schema v{data.schemaVersion}</Badge>
            <span className="pill">
              <Save size={12} /> Autosave {saveStatus}
            </span>
            <span className="pill">Max decoration unlocked: {maxUnlocked}</span>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="button" onClick={download}>
            <Download /> Export backup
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
      {importError ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone="danger" onDismiss={() => setImportError(null)}>
            {importError}
          </Notice>
        </div>
      ) : null}

      <div className="settings-grid">
        <section className="panel">
          <SectionHeading
            kicker="Content"
            title="Enabled DLC"
            hint="Formulas and decoration maxima adapt immediately."
          />
          <div className="panel-body stack-sm">
            {DLC_INFO.map((dlc) => (
              <Toggle
                key={dlc.id}
                checked={settings.dlc[dlc.id]}
                onChange={(checked) => setDlc(dlc.id, checked)}
                label={dlc.name}
                description={dlc.description}
              />
            ))}
            <div className="divider" />
            <div className="mini-list">
              {DLC_DECORATION_MAXIMA.map((tier) => (
                <div className="mini-list-row" key={tier.id}>
                  <span>{tier.label}</span>
                  <span>
                    headstone {tier.headstone} + fence {tier.fence} = <strong>{tier.total}</strong>
                  </span>
                </div>
              ))}
            </div>
            <p className="field-help">
              Turning DLC off does not destroy saved graves or decoration selections; it only
              removes their options and limits from current calculations.
            </p>
          </div>
        </section>

        <section className="panel">
          <SectionHeading
            kicker="Progression"
            title="Unlocks and sermon context"
            hint="Used for decoration limits and estimates."
          />
          <div className="panel-body stack-sm">
            <Toggle
              checked={settings.progression.hasCultist}
              onChange={(checked) => updateProgression({ hasCultist: checked })}
              label="Cultist perk unlocked"
              description="Lets you see the exact heart, brain and intestine values."
            />
            <NumberField
              label="Church rating"
              value={settings.progression.churchRating}
              min={0}
              max={100}
              onChange={(value) => updateProgression({ churchRating: value })}
              suffix="quality"
              help="Used for sermon success comparisons in the planner."
            />
            <div className="quick-numbers">
              <NumberField
                label="Money bonus"
                value={settings.progression.moneyBonusPercent}
                min={-100}
                max={500}
                onChange={(value) => updateProgression({ moneyBonusPercent: value })}
                suffix="%"
              />
              <NumberField
                label="Faith bonus"
                value={settings.progression.faithBonusPercent}
                min={-100}
                max={500}
                onChange={(value) => updateProgression({ faithBonusPercent: value })}
                suffix="%"
              />
            </div>
            <Notice tone="info">
              Sermon calculations are estimates. Exact rounding, perk interactions and prayer
              failure chance are not fully documented.
            </Notice>
          </div>
        </section>

        <section className="panel full">
          <SectionHeading
            kicker="Procedures"
            title="Unlocked grave decorations"
            hint={`${settings.unlockedDecorationIds.length} checked · ${maxUnlocked} maximum sum.`}
            actions={
              <>
                <button
                  type="button"
                  className="button small"
                  onClick={() => setAllDecorationsUnlocked(true)}
                >
                  <Check /> Unlock all available
                </button>
                <button
                  type="button"
                  className="button small ghost"
                  onClick={() => setAllDecorationsUnlocked(false)}
                >
                  Lock all
                </button>
              </>
            }
          />
          <div className="panel-body stack-sm">
            <div className="notice info">
              <Info />
              <div>
                The game may show a decoration in your catalogue before you have researched its
                technology. Uncheck anything you cannot build yet; the “max unlocked” figure in the
                calculator uses only checked items.
              </div>
            </div>
            <div className="unlock-groups">
              {Array.from(groupedDecorations.entries()).map(([technology, decorations]) => (
                <div className="unlock-group" key={technology}>
                  <h4>{technology}</h4>
                  <div className="unlock-list">
                    {decorations.map((decoration) => (
                      <label className="check-row" key={decoration.id}>
                        <input
                          type="checkbox"
                          checked={settings.unlockedDecorationIds.includes(decoration.id)}
                          onChange={() => toggleDecorationUnlock(decoration.id)}
                        />
                        {decoration.name}
                        <span>
                          {decoration.type === 'headstone' ? 'headstone' : 'fence'} +
                          {decoration.rating}
                          {decoration.dlc !== 'base'
                            ? ` · ${decoration.dlc === 'gameOfCrone' ? 'GoC' : 'BSS'}`
                            : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel">
          <SectionHeading
            kicker="Simulation"
            title="Available stock"
            hint="Not a game save reader. Set the resources you are willing to spend in a plan."
          />
          <div className="panel-body stack-sm">
            <div className="quick-numbers">
              {INJECTIONS.map((injection) => (
                <NumberField
                  key={injection.id}
                  label={injection.name}
                  value={stock[injection.id]}
                  min={0}
                  max={99}
                  onChange={(value) => setStock({ ...stock, [injection.id]: value })}
                  suffix="available"
                />
              ))}
            </div>
            <NumberField
              label="Sin Shards"
              value={shards}
              min={0}
              max={9999}
              onChange={setShards}
              suffix="shards"
              help="Enhancement costs are consumed from this simulated stock."
            />
            <div className="button-row">
              <button type="button" className="button small" onClick={saveStock}>
                <Save /> Save defaults
              </button>
              <button type="button" className="button small secondary" onClick={saveAndApplyStock}>
                Apply to current plans
              </button>
              <button
                type="button"
                className="button small ghost"
                onClick={() => {
                  setStock(defaultStock())
                  setShards(100)
                }}
              >
                Restore suggested values
              </button>
            </div>
            <button
              type="button"
              className="button small ghost"
              onClick={() => {
                calculatorResetStock()
                setNotice('Calculator stock reset to the saved defaults.')
              }}
            >
              Reset calculator stock only
            </button>
            <p className="field-help">
              Suggestions: 5 of each common injection and 100 Sin Shards for experimentation. These
              are not verified in-game prices or guaranteed quantities.
            </p>
          </div>
        </section>

        <section className="panel">
          <SectionHeading
            kicker="Interface"
            title="Display"
            hint="Readability options; no animation or layout shifts."
          />
          <div className="panel-body stack-sm">
            <Toggle
              checked={settings.display.showSignedValues}
              onChange={(checked) => updateDisplay({ showSignedValues: checked })}
              label="Show signed skull balances"
              description="Reveals hidden negative white and red values alongside displayed counts."
            />
            <Toggle
              checked={settings.display.showZombieDecimals}
              onChange={(checked) => updateDisplay({ showZombieDecimals: checked })}
              label="Show precise zombie percentages"
              description="Turn off to show the rounded percent the game displays."
            />
            <Toggle
              checked={settings.display.reducedMotion}
              onChange={(checked) => updateDisplay({ reducedMotion: checked })}
              label="Reduce motion"
              description="Disables page and toast transitions."
            />
          </div>
        </section>

        <section className="panel">
          <SectionHeading
            kicker="Optimizer"
            title="Search limits"
            hint="Limits protect the browser from expensive searches. Lower values return faster best-found plans."
          />
          <div className="panel-body stack-sm">
            <div className="quick-numbers">
              <NumberField
                label="Maximum actions"
                value={settings.optimizer.maxActions}
                min={1}
                max={100}
                onChange={(value) => updateOptimizer({ maxActions: value })}
                suffix="steps"
              />
              <NumberField
                label="State limit"
                value={settings.optimizer.maxStates}
                min={100}
                max={500000}
                step={1000}
                onChange={(value) => updateOptimizer({ maxStates: value })}
                suffix="states"
              />
            </div>
            <NumberField
              label="Time limit"
              value={settings.optimizer.timeLimitMs}
              min={50}
              max={20000}
              step={500}
              onChange={(value) => updateOptimizer({ timeLimitMs: value })}
              suffix="ms"
            />
            <p className="field-help">
              Plans are labelled “proven optimal” only when the state space is exhausted. Reduced
              limits produce “best found”.
            </p>
          </div>
        </section>

        <section className="panel full">
          <details className="disclosure">
            <summary>
              <SlidersHorizontal /> Relative cost weights
            </summary>
            <div className="disclosure-body stack-sm">
              <p className="field-help">
                These are relative planning weights, not verified coin prices or ingredient
                quantities. They decide whether the optimizer prefers an extraction, an injection or
                Sin Shard enhancement.
              </p>
              <div className="quick-numbers">
                {INJECTIONS.map((injection: InjectionDefinition) => (
                  <NumberField
                    key={injection.id}
                    label={injection.name}
                    value={settings.costWeights.injections[injection.id]}
                    min={0}
                    max={100}
                    onChange={(value) => updateInjectionWeight(injection.id, value)}
                    suffix="weight"
                  />
                ))}
              </div>
              <div className="quick-numbers">
                <NumberField
                  label="Extraction weight"
                  value={settings.costWeights.extraction}
                  min={0}
                  max={100}
                  onChange={(value) =>
                    updateCostWeights({ ...settings.costWeights, extraction: value })
                  }
                />
                <NumberField
                  label="Insertion weight"
                  value={settings.costWeights.insertion}
                  min={0}
                  max={100}
                  onChange={(value) =>
                    updateCostWeights({ ...settings.costWeights, insertion: value })
                  }
                />
                <NumberField
                  label="Enhancement per shard"
                  value={settings.costWeights.enhancementPerShard}
                  min={0}
                  max={100}
                  step={0.25}
                  onChange={(value) =>
                    updateCostWeights({ ...settings.costWeights, enhancementPerShard: value })
                  }
                />
                <NumberField
                  label="Surgical mistake"
                  value={settings.costWeights.mistake}
                  min={0}
                  max={100}
                  onChange={(value) =>
                    updateCostWeights({ ...settings.costWeights, mistake: value })
                  }
                />
              </div>
            </div>
          </details>
        </section>

        <section className="panel full">
          <SectionHeading
            kicker="Backup"
            title="Import and export"
            hint="Keep a local JSON backup. Import validates the schema and replaces current app data."
          />
          <div className="panel-body stack-sm">
            <div className="row">
              <button type="button" className="button secondary" onClick={download}>
                <Download /> Export all data
              </button>
              <label className="button">
                <Upload /> Import file
                <input
                  type="file"
                  accept="application/json,.json"
                  style={{ display: 'none' }}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () =>
                      importJson(typeof reader.result === 'string' ? reader.result : '')
                    reader.readAsText(file)
                    event.target.value = ''
                  }}
                />
              </label>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="import-text">
                <span className="label-main">Or paste a backup JSON</span>
              </label>
              <textarea
                id="import-text"
                className="textarea import-area"
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder='{"app":"graveyard-keeper-companion",...}'
              />
            </div>
            <button
              type="button"
              className="button small"
              onClick={() => importJson(importText)}
              disabled={!importText.trim()}
            >
              Import pasted JSON
            </button>
            <p className="field-help">
              Backups include settings, current preparation, saved corpses, graves, organ inventory
              and zombie candidates. They do not include any credentials or external data.
            </p>
          </div>
        </section>

        <section className="panel danger-zone">
          <SectionHeading
            kicker="Destructive"
            title="Reset local data"
            hint="This clears all saves and preferences in this browser. Export first if needed."
          />
          <div className="panel-body">
            <button type="button" className="button danger" onClick={() => setResetOpen(true)}>
              <RotateCcw /> Reset all local data
            </button>
          </div>
        </section>

        <section className="panel full">
          <SectionHeading
            kicker="About"
            title="Sources, scope and attribution"
            hint="Unofficial fan-made tool. Original code and SVG art; no game sprites are bundled."
          />
          <div className="panel-body stack-sm">
            <p className="small muted">
              Mechanics were verified against the locally installed GOG build 1.405, the detailed
              Graveyard Keeper DB, the community wiki and the supplied spreadsheet where readable.
              Where sources disagree, the implementation follows the game assembly and documents the
              decision in <span className="mono">docs/game-mechanics.md</span>.
            </p>
            <div className="row">
              <a className="button small" href="#/knowledge">
                <BookOpen /> Open Knowledge Base
              </a>
              <a
                className="button small"
                href="https://github.com/yisonPylkita/graveyard-keeper-companion"
                target="_blank"
                rel="noreferrer"
              >
                View source on GitHub
              </a>
            </div>
            <div className="row tiny faint">
              <span>Version 1.0.0</span>
              <span className="footer-dot">·</span>
              <span>MIT licensed original code</span>
              <span className="footer-dot">·</span>
              <span>
                Game names and assets remain the property of Lazy Bear Games and tinyBuild.
              </span>
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset all local data?"
        description="This cannot be undone. Export a backup first if you want to keep saved plans."
        footer={
          <>
            <button type="button" className="button ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() => {
                resetAll()
                setResetOpen(false)
                setNotice('All local data was reset.')
                window.setTimeout(() => window.location.reload(), 400)
              }}
            >
              <AlertTriangle /> Reset everything
            </button>
          </>
        }
      >
        <Notice tone="danger">
          Settings, the current simulation, saved corpses, graves, organ inventory and zombie
          candidates will all be removed from this browser.
        </Notice>
        <p className="small muted" style={{ marginTop: 10 }}>
          This does not affect your Graveyard Keeper save files. Formula research and page copy
          remain part of the application.
        </p>
        <p className="tiny faint">
          Current local snapshot: {data.calculator.name} ·{' '}
          {formatSigned(data.calculator.baseline.signedRed)}R /{' '}
          {formatSigned(data.calculator.baseline.signedWhite)}W baseline · {data.savedGraves.length}{' '}
          graves · {data.savedCorpses.length} saved corpses.
        </p>
      </Modal>
    </div>
  )
}
