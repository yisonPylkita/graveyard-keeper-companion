import { useState } from 'react'
import { Plus, Settings2, Skull } from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { CalculatorSession } from '../../state/types'
import type { DecorationConfiguration, OrganFamily, UseIntent } from '../../domain/types'
import type { CalculatorBaseline } from '../../state/types'
import { INJECTIONS, STANDARD_FAMILIES, PART_BY_FAMILY } from '../../data/parts'
import { DECORATION_BY_ID, DECORATIONS, isDecorationAvailable } from '../../data/decorations'
import { NumberField, NumberInput, SelectField, Toggle, Badge, Notice } from '../../components/ui'
import { SkullIcon } from '../../components/SkullIcon'
import { calculateDecorationBreakdown, maxDecorationForUnlocked } from '../../domain/graveyard'
import { formatSigned } from '../../domain/utils'

interface CalculatorInputsProps {
  session: CalculatorSession
  onBaselineChange: (baseline: CalculatorBaseline) => void
  onDecorationsChange: (decorations: DecorationConfiguration) => void
}

export function CalculatorInputs({
  session,
  onBaselineChange,
  onDecorationsChange,
}: CalculatorInputsProps) {
  const { data, setCalculatorIntent, calculatorReset } = useApp()
  const settings = data.settings
  const maxUnlocked = maxDecorationForUnlocked(settings.unlockedDecorationIds, settings.dlc)
  const breakdown = calculateDecorationBreakdown(session.decorations)
  const [advancedOpen, setAdvancedOpen] = useState(
    session.baseline.signedRed < 0 || session.baseline.signedWhite < 0,
  )
  const updateBaseline = (patch: Partial<CalculatorBaseline>) => {
    onBaselineChange({ ...session.baseline, ...patch })
  }

  const updateDecorations = (patch: Partial<DecorationConfiguration>) => {
    onDecorationsChange({ ...session.decorations, ...patch })
  }

  const togglePresentFamily = (family: OrganFamily, present: boolean) => {
    const current = session.baseline.presentStandardFamilies
    const next = present
      ? [...new Set([...current, family])]
      : current.filter((candidate) => candidate !== family)
    onBaselineChange({ ...session.baseline, presentStandardFamilies: next })
  }

  const toggleAppliedInjection = (id: (typeof INJECTIONS)[number]['id'], applied: boolean) => {
    const current = session.baseline.appliedInjections
    const next = applied
      ? [...new Set([...current, id])]
      : current.filter((candidate) => candidate !== id)
    onBaselineChange({ ...session.baseline, appliedInjections: next })
  }

  const headstoneOptions = DECORATIONS.filter(
    (decoration) =>
      decoration.type === 'headstone' && isDecorationAvailable(decoration, settings.dlc),
  )
  const fenceOptions = DECORATIONS.filter(
    (decoration) => decoration.type === 'fence' && isDecorationAvailable(decoration, settings.dlc),
  )

  const displayedRed = Math.max(0, session.baseline.signedRed)
  const displayedWhite = Math.max(0, session.baseline.signedWhite)
  const selectedDecorationsDisabled = [session.decorations.headstoneId, session.decorations.fenceId]
    .map((id) => (id ? DECORATION_BY_ID[id] : undefined))
    .filter((decoration) => decoration !== undefined)
    .some((decoration) => !isDecorationAvailable(decoration, settings.dlc))

  return (
    <div className="stack">
      <section className="panel accent">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Starting point</span>
            <h2 className="panel-title">Corpse inputs</h2>
            <p className="panel-hint">
              Enter the skulls and freshness shown in game. Changes start a fresh simulation.
            </p>
          </div>
          <Badge tone={session.mode === 'advanced' ? 'gold' : 'default'}>
            {session.mode === 'advanced' ? 'Advanced' : 'Quick'}
          </Badge>
        </div>
        <div className="panel-body stack-sm">
          {session.mode === 'advanced' ? (
            <div className="notice info">
              <Skull />
              <div>
                <strong>Advanced assembly loaded.</strong> Editing these starting values converts
                the calculator back to quick mode and aggregates the three important organs.
              </div>
            </div>
          ) : null}

          <div className="quick-numbers">
            <div className="skull-stepper red">
              <div className="stepper-icon">
                <SkullIcon variant="red" size={17} />
                Red skulls
                {session.baseline.signedRed < 0 ? (
                  <span className="badge red" style={{ marginLeft: 'auto' }}>
                    hidden {session.baseline.signedRed}
                  </span>
                ) : null}
              </div>
              <NumberField
                label="Displayed red"
                value={displayedRed}
                min={0}
                max={40}
                onChange={(value) => updateBaseline({ signedRed: value })}
                suffix="red"
                ariaLabel="Displayed red skulls"
              />
            </div>
            <div className="skull-stepper white">
              <div className="stepper-icon">
                <SkullIcon variant="white" size={17} />
                White skulls
                {session.baseline.signedWhite < 0 ? (
                  <span className="badge red" style={{ marginLeft: 'auto' }}>
                    hidden {session.baseline.signedWhite}
                  </span>
                ) : null}
              </div>
              <NumberField
                label="Total white"
                value={displayedWhite}
                min={0}
                max={40}
                onChange={(value) => updateBaseline({ signedWhite: value })}
                suffix="white"
                ariaLabel="Total white skulls"
              />
            </div>
          </div>

          <div className="row" style={{ gap: 14 }}>
            <div className="field" style={{ flex: '1 1 200px' }}>
              <label className="field-label" htmlFor="freshness-input">
                <span className="label-main">Freshness</span>
                <span>{session.baseline.freshness.toFixed(1)}%</span>
              </label>
              <input
                id="freshness-input"
                className="range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={session.baseline.freshness}
                onChange={(event) => updateBaseline({ freshness: Number(event.target.value) })}
              />
              <div className="range-labels">
                <span>0%</span>
                <span>90%</span>
                <span>100%</span>
              </div>
            </div>
            <div style={{ flex: '0 0 138px' }}>
              <NumberField
                label="Exact"
                value={session.baseline.freshness}
                min={0}
                max={100}
                step={0.1}
                suffix="%"
                onChange={(value) => updateBaseline({ freshness: value })}
              />
            </div>
          </div>
          <p className="field-help">
            The game rounds freshness up and treats anything above 90% as fully fresh. At exactly
            90%, only 90% of white potential is usable.
          </p>

          <div className="row-between">
            <Toggle
              checked={session.baseline.greenSkullsOverride !== null}
              onChange={(checked) => {
                const rounded = Math.ceil(session.baseline.freshness)
                const effective = rounded > 90 ? 100 : rounded
                const usable = Math.floor((displayedWhite * effective) / 100)
                updateBaseline({
                  greenSkullsOverride: checked ? Math.max(0, displayedWhite - usable) : null,
                })
              }}
              label="Use visible green skulls instead"
              description="Overrides the burial decay estimate; freshness still decides resurrection."
            />
          </div>
          {session.baseline.greenSkullsOverride !== null ? (
            <NumberField
              label="Visible green skulls"
              value={session.baseline.greenSkullsOverride}
              min={0}
              max={displayedWhite}
              onChange={(value) => updateBaseline({ greenSkullsOverride: value })}
              suffix="lost"
              help="Manual green input replaces the freshness-based burial decay. It is not applied twice."
            />
          ) : null}

          <div className="field">
            <span className="field-label">
              <span className="label-main">Intended use</span>
            </span>
            <div className="segmented" role="group" aria-label="Intended corpse use">
              {(
                [
                  ['burial', 'Burial'],
                  ['cremation', 'Cremation'],
                  ['zombie', 'Zombie'],
                ] as Array<[UseIntent, string]>
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="segment"
                  aria-pressed={session.useIntent === value}
                  onClick={() => setCalculatorIntent(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="field-help">
              {session.useIntent === 'burial'
                ? 'Burial uses freshness-adjusted white skulls and grave decoration capacity.'
                : session.useIntent === 'zombie'
                  ? 'Zombies use underlying white skulls; red skulls do not reduce efficiency.'
                  : 'Cremation gives salt and ash resources; burial rating is shown for comparison.'}
            </p>
          </div>

          <details
            className="disclosure"
            open={advancedOpen}
            onToggle={(event) => setAdvancedOpen((event.target as HTMLDetailsElement).open)}
          >
            <summary>
              <Settings2 /> Precision, existing work & hidden values
            </summary>
            <div className="disclosure-body stack-sm">
              <div className="quick-numbers">
                <NumberField
                  label="Signed red (advanced)"
                  value={session.baseline.signedRed}
                  min={-20}
                  max={40}
                  onChange={(value) => updateBaseline({ signedRed: value })}
                  suffix="red"
                  help="Can be negative while the game displays 0 red skulls."
                />
                <NumberField
                  label="Signed white (advanced)"
                  value={session.baseline.signedWhite}
                  min={-20}
                  max={40}
                  onChange={(value) => updateBaseline({ signedWhite: value })}
                  suffix="white"
                />
              </div>
              {session.baseline.signedRed < 0 ? (
                <p className="field-help">
                  Hidden negative red: {formatSigned(session.baseline.signedRed)}. It never creates
                  positive grave points, and Lye can consume it. Displayed red is 0.
                </p>
              ) : null}

              <div className="field">
                <span className="field-label">
                  <span className="label-main">Standard parts still present</span>
                </span>
                <div className="check-grid">
                  {STANDARD_FAMILIES.map((family) => (
                    <label key={family} className="check-row">
                      <input
                        type="checkbox"
                        checked={session.baseline.presentStandardFamilies.includes(family)}
                        onChange={(event) => togglePresentFamily(family, event.target.checked)}
                      />
                      {PART_BY_FAMILY[family].name}
                      <span>
                        {formatSigned(PART_BY_FAMILY[family].red)}R /{' '}
                        {formatSigned(PART_BY_FAMILY[family].white)}W
                      </span>
                    </label>
                  ))}
                </div>
                <p className="field-help">
                  Unchecked parts go to the preparation tray. Current skull totals stay as entered.
                </p>
              </div>

              <div className="field">
                <span className="field-label">
                  <span className="label-main">Already-applied injections</span>
                </span>
                <div className="check-grid">
                  {INJECTIONS.map((injection) => (
                    <label key={injection.id} className="check-row">
                      <input
                        type="checkbox"
                        checked={session.baseline.appliedInjections.includes(injection.id)}
                        onChange={(event) =>
                          toggleAppliedInjection(injection.id, event.target.checked)
                        }
                      />
                      {injection.name}
                      <span>
                        {injection.freshnessEffect === 'none'
                          ? `${formatSigned(injection.red)}R / ${formatSigned(injection.white)}W`
                          : injection.freshnessEffect === 'restore'
                            ? 'freshness'
                            : 'preserve'}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="field-help">
                  Totals are adjusted so the entered skull counts remain the current totals.
                </p>
              </div>

              <NumberField
                label="Existing surgical mistakes"
                value={session.baseline.surgicalMistakes}
                min={0}
                max={10}
                onChange={(value) => updateBaseline({ surgicalMistakes: value })}
                suffix="mistakes"
                help="Each mistake contributes +1 red and -1 white and cannot be extracted."
              />
              <div className="button-row">
                <button
                  type="button"
                  className="button ghost small"
                  onClick={() => calculatorReset()}
                >
                  Reset simulation
                </button>
                <a className="button ghost small" href="#/organs">
                  <Plus /> Exact organs in Workshop
                </a>
              </div>
            </div>
          </details>

          <p className="tiny faint">
            Quick mode treats heart, brain and intestines as one aggregated contribution. Use the
            Organ Workshop when you know their individual values.
          </p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Grave setup</span>
            <h2 className="panel-title">Decorations & condition</h2>
            <p className="panel-hint">
              {breakdown.effectiveTotal} effective decoration point
              {breakdown.effectiveTotal === 1 ? '' : 's'} · maximum unlocked {maxUnlocked}
            </p>
          </div>
        </div>
        <div className="panel-body stack-sm">
          {selectedDecorationsDisabled ? (
            <Notice tone="warning">
              The selected headstone or fence belongs to a DLC that is currently disabled. Its
              rating is still included in this saved configuration. Enable the DLC in Settings or
              choose a different decoration.
            </Notice>
          ) : null}
          <div className="quick-numbers">
            <SelectField
              label="Headstone"
              value={session.decorations.headstoneId}
              onChange={(event) => updateDecorations({ headstoneId: event.target.value })}
            >
              <option value="">None</option>
              {(['base', 'gameOfCrone', 'betterSaveSoul'] as const).map((dlc) => {
                const options = headstoneOptions.filter((decoration) => decoration.dlc === dlc)
                if (options.length === 0) return null
                return (
                  <optgroup
                    key={dlc}
                    label={
                      dlc === 'base'
                        ? 'Base game'
                        : dlc === 'gameOfCrone'
                          ? 'Game of Crone'
                          : 'Better Save Soul'
                    }
                  >
                    {options.map((decoration) => (
                      <option key={decoration.id} value={decoration.id}>
                        {decoration.name} (+{decoration.rating})
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </SelectField>
            <SelectField
              label="Fence"
              value={session.decorations.fenceId}
              onChange={(event) => updateDecorations({ fenceId: event.target.value })}
            >
              <option value="">None</option>
              {(['base', 'gameOfCrone', 'betterSaveSoul'] as const).map((dlc) => {
                const options = fenceOptions.filter((decoration) => decoration.dlc === dlc)
                if (options.length === 0) return null
                return (
                  <optgroup
                    key={dlc}
                    label={
                      dlc === 'base'
                        ? 'Base game'
                        : dlc === 'gameOfCrone'
                          ? 'Game of Crone'
                          : 'Better Save Soul'
                    }
                  >
                    {options.map((decoration) => (
                      <option key={decoration.id} value={decoration.id}>
                        {decoration.name} (+{decoration.rating})
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </SelectField>
          </div>

          <div className="quick-numbers">
            <NumberInput
              label="Headstone condition"
              value={session.decorations.headstoneCondition}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => updateDecorations({ headstoneCondition: value })}
            />
            <NumberInput
              label="Fence condition"
              value={session.decorations.fenceCondition}
              min={0}
              max={100}
              suffix="%"
              onChange={(value) => updateDecorations({ fenceCondition: value })}
            />
          </div>
          <Toggle
            checked={session.decorations.priestessRing}
            onChange={(checked) => updateDecorations({ priestessRing: checked })}
            label="Priestess’ Ring on the body"
            description="Adds +1 decoration point. Optional and not part of the 26-point DLC maximum."
          />
          <div className="capacity-bar" aria-hidden="true">
            <div
              className="capacity-fill"
              style={{
                width: `${Math.min(100, (breakdown.effectiveTotal / Math.max(1, maxUnlocked)) * 100)}%`,
              }}
            />
          </div>
          <div className="capacity-labels">
            <span>0</span>
            <span>
              {breakdown.effectiveTotal} / {maxUnlocked} decoration
            </span>
            <span>{maxUnlocked}</span>
          </div>
          <p className="field-help">
            Each piece is condition-adjusted and rounded to one decimal separately, then the
            combined decoration total is floored. Maximum unlocked is based on your Settings.
          </p>
        </div>
      </section>
    </div>
  )
}
