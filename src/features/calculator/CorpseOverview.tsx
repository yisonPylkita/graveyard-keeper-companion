import { Info, Skull as SkullIconLucide } from 'lucide-react'
import { useApp } from '../../state/useApp'
import type { CalculatorSession } from '../../state/types'
import { calculateCorpseMetrics } from '../../domain/corpse'
import { calculateGraveRating, maxDecorationForUnlocked } from '../../domain/graveyard'
import { calculateZombieMetrics } from '../../domain/zombies'
import { Stat, Badge } from '../../components/ui'
import { SkullRow } from '../../components/SkullRow'
import { SkullIcon } from '../../components/SkullIcon'
import { formatSigned } from '../../domain/utils'

export function CorpseOverview({ session }: { session: CalculatorSession }) {
  const { data } = useApp()
  const prep = session.prep
  const metrics = calculateCorpseMetrics(prep.corpse)
  const maxUnlocked = maxDecorationForUnlocked(
    data.settings.unlockedDecorationIds,
    data.settings.dlc,
  )
  const grave = calculateGraveRating(prep, session.decorations, maxUnlocked)
  const zombie = calculateZombieMetrics(prep.corpse)
  const initial = session.history[0] ?? prep
  const initialMetrics = calculateCorpseMetrics(initial.corpse)
  const initialGrave = calculateGraveRating(initial, session.decorations, maxUnlocked)
  const hasChanges = session.historyIndex > 0
  const capacityMax = Math.max(1, Math.max(grave.maxUnlockedDecoration, 1))
  const capacityPercent = Math.max(-20, Math.min(100, (grave.graveRating / capacityMax) * 100))
  const conditionLabel = metrics.freshness.manualOverride
    ? 'Green override active'
    : metrics.freshness.effectiveFreshness === 100 && metrics.freshness.freshness < 100
      ? 'Rounded above 90%: treated as fully fresh'
      : metrics.freshness.freshness === 100
        ? 'Fully fresh'
        : 'Decay reduces burial whites'

  return (
    <div className="stack">
      <section className="panel accent">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Live result</span>
            <h2 className="panel-title">Prepared corpse</h2>
            <p className="panel-hint">Signed totals update as you extract, insert and embalm.</p>
          </div>
          <div className="row">
            {metrics.displayedRed === 0 ? <Badge tone="green">No visible red</Badge> : null}
            {zombie.resurrectionEligible ? <Badge tone="gold">Resurrectable</Badge> : null}
            {!zombie.resurrectionEligible ? <Badge tone="red">Below 90% fresh</Badge> : null}
          </div>
        </div>
        <div className="panel-body stack-sm">
          <SkullRow
            red={metrics.displayedRed}
            white={metrics.totalWhite}
            green={metrics.freshness.greenSkulls}
            title="Current corpse"
          />
          <div className="row-between tiny faint">
            <span>
              Freshness {metrics.freshness.freshness.toFixed(1)}% · effective{' '}
              {metrics.freshness.effectiveFreshness}% · usable {metrics.freshness.usableWhite} /{' '}
              {metrics.totalWhite} white
            </span>
            <span>{conditionLabel}</span>
          </div>
          {data.settings.display.showSignedValues ? (
            <div className="row tiny">
              <span className="pill">
                signed red <strong>{formatSigned(metrics.signedRed)}</strong>
              </span>
              <span className="pill">
                signed white <strong>{formatSigned(metrics.signedWhite)}</strong>
              </span>
            </div>
          ) : null}

          <div className="stat-grid" style={{ marginTop: 4 }}>
            <Stat
              label="Grave rating"
              value={grave.graveRating > 0 ? `+${grave.graveRating}` : grave.graveRating}
              tone={grave.graveRating < 0 ? 'red' : grave.graveRating > 0 ? 'gold' : 'default'}
              hint={
                grave.graveRating < 0
                  ? 'Red skulls exceed current decoration. This grave lowers the graveyard.'
                  : grave.unusedDecoration > 0
                    ? `${grave.unusedDecoration} decoration point${
                        grave.unusedDecoration === 1 ? '' : 's'
                      } wasted.`
                    : 'Uses current decoration and condition.'
              }
            />
            <Stat
              label="Usable white"
              value={metrics.freshness.usableWhite}
              tone="ivory"
              hint={`${metrics.totalWhite} total white · ${metrics.freshness.lostWhite} lost`}
            />
            <Stat
              label="Zombie efficiency"
              value={
                data.settings.display.showZombieDecimals
                  ? `${zombie.efficiencyPercent.toFixed(1)}%`
                  : `${zombie.gameRoundedPercent}%`
              }
              tone="positive"
              hint={
                zombie.resurrectionEligible
                  ? '≥90% fresh; can be resurrected.'
                  : 'Needs Restore or a fresher corpse.'
              }
            />
            <Stat
              label="Max, unlocked decorations"
              value={grave.maxRatingWithUnlockedDecorations}
              tone={grave.maxRatingWithUnlockedDecorations > grave.graveRating ? 'gold' : 'default'}
              hint={`${maxUnlocked} decoration points available.`}
            />
            <Stat
              label="Decoration needed"
              value={grave.decorationNeededForFullPotential}
              hint="Displayed red + usable white."
            />
            <Stat
              label="Wasted decoration"
              value={grave.unusedDecoration}
              tone={grave.unusedDecoration > 0 ? 'red' : 'default'}
              hint={
                grave.unusedDecoration > 0
                  ? 'The corpse cannot use all decoration points.'
                  : 'No decoration is wasted.'
              }
            />
          </div>

          <div>
            <div className="capacity-bar">
              <div
                className={`capacity-fill ${grave.graveRating < 0 ? 'negative' : ''}`}
                style={{ width: `${Math.abs(capacityPercent)}%` }}
              />
            </div>
            <div className="capacity-labels">
              <span>{grave.graveRating < 0 ? 'Negative contribution' : '0'}</span>
              <span>
                {grave.graveRating} of {grave.maxRatingWithUnlockedDecorations} achievable
              </span>
              <span>{grave.maxRatingWithUnlockedDecorations}</span>
            </div>
          </div>

          {hasChanges ? (
            <div style={{ marginTop: 6 }}>
              <div className="panel-kicker" style={{ marginBottom: 7 }}>
                Starting corpse → prepared
              </div>
              <div className="quick-numbers">
                <div className="subpanel">
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <strong style={{ fontSize: '0.77rem' }}>Initial</strong>
                    <span className="tiny faint">
                      {initialMetrics.totalWhite}W · {initialMetrics.displayedRed}R
                    </span>
                  </div>
                  <SkullRow
                    red={initialMetrics.displayedRed}
                    white={initialMetrics.totalWhite}
                    green={initialMetrics.freshness.greenSkulls}
                    size={15}
                  />
                  <div className="tiny faint" style={{ marginTop: 6 }}>
                    Grave {initialGrave.graveRating} → now {grave.graveRating} (
                    {grave.graveRating - initialGrave.graveRating >= 0 ? '+' : ''}
                    {grave.graveRating - initialGrave.graveRating})
                  </div>
                </div>
                <div className="subpanel" style={{ borderColor: 'var(--line-strong)' }}>
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <strong style={{ fontSize: '0.77rem' }}>Current</strong>
                    <span className="tiny gold">
                      {metrics.totalWhite}W · {metrics.displayedRed}R
                    </span>
                  </div>
                  <SkullRow
                    red={metrics.displayedRed}
                    white={metrics.totalWhite}
                    green={metrics.freshness.greenSkulls}
                    size={15}
                  />
                  <div className="tiny faint" style={{ marginTop: 6 }}>
                    {grave.graveRating >= 0 ? '+' : ''}
                    {grave.graveRating} grave rating with current decorations.
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {metrics.signedRed < 0 ? (
            <div className="notice info">
              <Info />
              <div>
                Signed red is {formatSigned(metrics.signedRed)} even though the game displays 0.
                Hidden negative red never adds positive grave points and can be consumed by Lye.
              </div>
            </div>
          ) : null}
          {metrics.signedWhite < 0 ? (
            <div className="notice warning">
              <Info />
              <div>
                Signed white is {formatSigned(metrics.signedWhite)}; displayed white is 0. Removing
                parts can expose more hidden negative white.
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Interpretation</span>
            <h2 className="panel-title">What these numbers mean</h2>
          </div>
          <SkullIconLucide size={18} color="var(--gold)" aria-hidden="true" />
        </div>
        <div className="panel-body stack-sm">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <SkullIcon variant="red" size={18} />
            <div className="small muted" style={{ flex: 1 }}>
              <strong style={{ color: 'var(--parchment)' }}>Red skulls</strong> subtract one grave
              rating each. Decorations compensate for red first. Current displayed red:{' '}
              <strong>{metrics.displayedRed}</strong>.
            </div>
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <SkullIcon variant="white" size={18} />
            <div className="small muted" style={{ flex: 1 }}>
              <strong style={{ color: 'var(--parchment)' }}>White skulls</strong> set the maximum
              grave contribution. Decoration beyond red + usable white is wasted. Current usable:{' '}
              <strong>{metrics.freshness.usableWhite}</strong>.
            </div>
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <SkullIcon variant="green" size={18} />
            <div className="small muted" style={{ flex: 1 }}>
              <strong style={{ color: 'var(--parchment)' }}>Green / lost</strong> white is decay for
              burial only. It does not reduce zombie efficiency. Manual green override is{' '}
              {metrics.freshness.manualOverride ? 'active' : 'off'}.
            </div>
          </div>
          <div className="notice info">
            <Info />
            <div>
              Grave rating ={' '}
              <span className="mono">min(usable white, floor(decoration) − displayed red)</span>.
              This calculator keeps signed internal values and never clamps them after an
              intermediate step.
            </div>
          </div>
          <div className="row tiny faint">
            <span>
              Max if fully repaired today:{' '}
              <strong className="muted">{grave.maxRatingWithCurrentDecorations}</strong>
            </span>
            <span className="footer-dot">·</span>
            <span>
              Maximum corpse potential:{' '}
              <strong className="muted">{metrics.totalWhite} white</strong>
            </span>
            <span className="footer-dot">·</span>
            <span>
              Zombie coefficient:{' '}
              <strong className="muted">{zombie.efficiencyPercent.toFixed(2)}%</strong>
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
