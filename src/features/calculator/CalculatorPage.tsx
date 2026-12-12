import { useState } from 'react'
import {
  BookmarkPlus,
  Check,
  Copy,
  FlaskConical,
  Info,
  Save,
  Share2,
  Skull,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../../state/useApp'
import { PRESETS } from '../../state/presets'
import { createShareToken } from '../../storage/storage'
import { calculateCorpseMetrics } from '../../domain/corpse'
import { calculateGraveRating, maxDecorationForUnlocked } from '../../domain/graveyard'
import { calculateZombieMetrics } from '../../domain/zombies'
import { Modal, Notice, TextInput, Badge } from '../../components/ui'
import { CalculatorInputs } from './CalculatorInputs'
import { CorpseOverview } from './CorpseOverview'
import { ActionSimulator } from './ActionSimulator'
import { OptimizerPanel } from './OptimizerPanel'
import { SavedCorpsesPanel } from './SavedCorpsesPanel'

type SaveMode = 'corpse' | 'grave' | null

export function CalculatorPage() {
  const {
    data,
    reinitializeCalculator,
    setCalculatorDecorations,
    loadPreset,
    saveCorpse,
    saveGraveFromCalculator,
    setCalculatorName,
  } = useApp()
  const session = data.calculator
  const settings = data.settings
  const [saveMode, setSaveMode] = useState<SaveMode>(null)
  const [saveName, setSaveName] = useState('')
  const [saveNotes, setSaveNotes] = useState('')
  const [notice, setNotice] = useState<{
    tone: 'success' | 'danger' | 'info'
    text: string
  } | null>(null)
  const [copied, setCopied] = useState(false)

  const metrics = calculateCorpseMetrics(session.prep.corpse)
  const maxUnlocked = maxDecorationForUnlocked(settings.unlockedDecorationIds, settings.dlc)
  const grave = calculateGraveRating(session.prep, session.decorations, maxUnlocked)
  const zombie = calculateZombieMetrics(session.prep.corpse)

  const openSave = (mode: Exclude<SaveMode, null>) => {
    setSaveMode(mode)
    setSaveName(
      mode === 'corpse'
        ? session.name === 'New corpse'
          ? 'Prepared corpse'
          : session.name
        : `Grave ${data.savedGraves.length + 1}`,
    )
    setSaveNotes('')
  }

  const submitSave = () => {
    if (saveMode === 'corpse') {
      const saved = saveCorpse(saveName, saveNotes)
      if (saved) {
        setNotice({ tone: 'success', text: `Saved corpse “${saved.name}” in this browser.` })
        setSaveMode(null)
      }
    }
    if (saveMode === 'grave') {
      const saved = saveGraveFromCalculator(saveName, saveNotes)
      if (saved) {
        setNotice({ tone: 'success', text: `Saved grave “${saved.name}” to the planner.` })
        setSaveMode(null)
      }
    }
  }

  const share = async () => {
    const token = createShareToken(session, settings)
    const url = new URL(window.location.href)
    url.hash = `#/calculator?plan=${token}`
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setNotice({
        tone: 'success',
        text: 'Share link copied. It contains only this preparation plan and DLC settings.',
      })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this share link:', url.toString())
    }
  }

  const load = (presetId: string) => {
    const preset = PRESETS.find((candidate) => candidate.id === presetId)
    if (!preset) return
    if (
      session.historyIndex > 0 &&
      !window.confirm('Load this preset? The current simulation history will be replaced.')
    ) {
      return
    }
    loadPreset(preset)
    setNotice({ tone: 'info', text: `Loaded preset: ${preset.name}.` })
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Corpse preparation</span>
          <h1>Corpse Calculator</h1>
          <p className="page-lead">
            Enter the corpse you have, see exactly what every operation does, and find a legal
            preparation sequence. Built for the original game and its DLCs.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="gold">v1.405 rules</Badge>
            <span className="pill">
              <Skull size={12} /> {metrics.displayedRed} red · {metrics.totalWhite} white
            </span>
            <span className="pill">
              <FlaskConical size={12} /> {session.prep.corpse.injections.length} injections
            </span>
            <span className="pill">Grave {grave.graveRating}</span>
            <span className="pill">Zombie {zombie.efficiencyPercent.toFixed(1)}%</span>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="button secondary" onClick={() => openSave('grave')}>
            <BookmarkPlus /> Save grave
          </button>
          <button type="button" className="button" onClick={() => openSave('corpse')}>
            <Save /> Save corpse
          </button>
          <button type="button" className="button" onClick={() => void share()}>
            {copied ? <Check /> : <Share2 />} {copied ? 'Copied' : 'Share plan'}
          </button>
        </div>
      </header>

      {notice ? (
        <div style={{ marginBottom: 15 }}>
          <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Notice>
        </div>
      ) : null}

      <details className="disclosure" style={{ marginBottom: 18 }}>
        <summary>
          <Sparkles /> Load a preset scenario
        </summary>
        <div className="disclosure-body">
          <div className="preset-grid">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-card"
                onClick={() => load(preset.id)}
                title={preset.description}
              >
                <strong>{preset.name}</strong>
                <span>{preset.tagline}</span>
                <span className="badge">{preset.advancedPrep ? 'Advanced' : 'Quick'}</span>
              </button>
            ))}
          </div>
          <p className="field-help" style={{ marginTop: 9 }}>
            Presets load into the current calculator. Existing simulation actions are replaced; save
            a corpse first if you want to keep them.
          </p>
        </div>
      </details>

      <div className="layout calculator-layout">
        <div className="stack">
          <CalculatorInputs
            session={session}
            onBaselineChange={reinitializeCalculator}
            onDecorationsChange={setCalculatorDecorations}
          />
          <section className="panel">
            <div className="panel-header">
              <div>
                <span className="panel-kicker">Session</span>
                <h2 className="panel-title">Current plan</h2>
                <p className="panel-hint">
                  {session.name} · {session.history.length - 1} recorded operation
                  {session.history.length - 1 === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <div className="panel-body stack-sm">
              <TextInput
                label="Plan name"
                value={session.name}
                onChange={setCalculatorName}
                placeholder="e.g. Perfect 26 for north row"
              />
              <div className="notice info">
                <Info />
                <div>
                  This app is a planning tool. Saving and applying plans only changes local app
                  data, never the game save.
                </div>
              </div>
            </div>
          </section>
          <SavedCorpsesPanel />
        </div>
        <div className="stack">
          <CorpseOverview session={session} />
          <ActionSimulator session={session} />
          <OptimizerPanel session={session} />
        </div>
      </div>

      <Modal
        open={saveMode !== null}
        onClose={() => setSaveMode(null)}
        title={saveMode === 'grave' ? 'Save grave to planner' : 'Save corpse preparation'}
        description={
          saveMode === 'grave'
            ? `Stores the current ${metrics.displayedRed}R / ${metrics.totalWhite}W corpse and its decorations.`
            : 'Stores the starting corpse, current simulated state and action history locally.'
        }
        footer={
          <>
            <button type="button" className="button ghost" onClick={() => setSaveMode(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="button primary"
              onClick={submitSave}
              disabled={!saveName.trim()}
            >
              <Copy /> Save
            </button>
          </>
        }
      >
        <div className="stack-sm">
          <TextInput
            label={saveMode === 'grave' ? 'Grave name or plot ID' : 'Corpse name'}
            value={saveName}
            onChange={setSaveName}
            placeholder={saveMode === 'grave' ? 'North row grave 3' : '26-white candidate'}
          />
          <div className="field">
            <label className="field-label" htmlFor="save-notes">
              <span className="label-main">Notes</span>
            </label>
            <textarea
              id="save-notes"
              className="textarea"
              value={saveNotes}
              onChange={(event) => setSaveNotes(event.target.value)}
              placeholder="Optional notes for later"
            />
          </div>
          <div className="notice info">
            <Info />
            <div>
              {saveMode === 'grave'
                ? `Grave rating with current decorations: ${grave.graveRating}. Maximum unlocked: ${grave.maxRatingWithUnlockedDecorations}.`
                : `Current corpse: ${metrics.displayedRed} red, ${metrics.totalWhite} white, ${metrics.freshness.usableWhite} usable, ${Math.round(metrics.freshness.freshness)}% fresh.`}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
