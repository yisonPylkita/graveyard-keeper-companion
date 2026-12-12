import type { ReactNode } from 'react'
import { Badge } from '../../components/ui'
import { applyAction, type PreparationAction } from '../../domain/actions'
import {
  createAdvancedPreparation,
  createOrgan,
  createQuickPreparation,
  calculateCorpseMetrics,
} from '../../domain/corpse'
import { calculateGraveRating } from '../../domain/graveyard'
import { INJECTIONS, PART_DEFINITIONS, PART_BY_FAMILY, INJECTION_BY_ID } from '../../data/parts'
import { DECORATIONS, DLC_DECORATION_MAXIMA } from '../../data/decorations'
import { enhancementTotalCost } from '../../domain/enhancement'
import { calculateZombieMetrics } from '../../domain/zombies'
import { formatCopper, estimateSermon } from '../../domain/sermon'
import { formatSigned } from '../../domain/utils'
import type { DecorationConfiguration, PreparationState } from '../../domain/types'
import { SOURCES } from '../../data/graveyard'

export interface KnowledgeArticle {
  id: string
  title: string
  category: string
  summary: string
  keywords: string[]
  render: () => ReactNode
}

function Formula({ children }: { children: ReactNode }) {
  return <span className="formula">{children}</span>
}

const decorativeHeadstoneIds = new Map([
  [0, ''],
  [1, 'wooden-marker'],
  [2, 'gravestone'],
  [3, 'stone-cross'],
  [4, 'stone-cross-ii'],
  [7, 'marble-sculpture'],
  [12, 'stone-sculpture-vi'],
])

function GraveScoringExample() {
  const prep = createAdvancedPreparation({
    parts: {},
    unresolved: { red: 2, white: 5 },
  })
  const rows = [0, 1, 2, 3, 4, 7, 12].map((points) => {
    const config: DecorationConfiguration = {
      headstoneId: decorativeHeadstoneIds.get(points) ?? '',
      fenceId: '',
      headstoneCondition: 100,
      fenceCondition: 100,
      priestessRing: false,
    }
    const result = calculateGraveRating(prep, config, 12)
    return { points, rating: result.graveRating }
  })
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Decoration points</th>
            <th>Grave rating</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.points}>
              <td>{row.points}</td>
              <td>
                <strong>{row.rating}</strong>
              </td>
              <td className="tiny">
                {Math.min(row.points, 7) - 2 < 5
                  ? `${row.points} − 2 red = ${row.points - 2}`
                  : `Capped at usable white 5`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FreshnessExample() {
  const rows = [
    [2, 100],
    [2, 95],
    [2, 91],
    [2, 90],
    [2, 50],
    [10, 80],
  ] as const
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Total white</th>
            <th>Freshness</th>
            <th>Usable white</th>
            <th>Lost / green</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([white, freshness]) => {
            const result = calculateCorpseMetrics(
              createAdvancedPreparation({
                parts: {},
                unresolved: { red: 0, white },
                freshness,
              }).corpse,
            ).freshness
            return (
              <tr key={`${white}-${freshness}`}>
                <td>{white}</td>
                <td>{freshness}%</td>
                <td>
                  <strong>{result.usableWhite}</strong>
                </td>
                <td>{result.greenSkulls}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function AutopsyTable() {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Part</th>
            <th>Inside body</th>
            <th>Removal change</th>
            <th>Enhanceable</th>
          </tr>
        </thead>
        <tbody>
          {PART_DEFINITIONS.map((part) => (
            <tr key={part.family}>
              <td>
                <strong>{part.name}</strong>
                {part.variable ? <Badge>variable</Badge> : null}
              </td>
              <td>
                {formatSigned(part.red)}R / {formatSigned(part.white)}W
              </td>
              <td>
                {formatSigned(-part.red)}R / {formatSigned(-part.white)}W
              </td>
              <td>{part.enhanceable ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function InjectionTable() {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Injection</th>
            <th>Red</th>
            <th>White</th>
            <th>Requirement / note</th>
          </tr>
        </thead>
        <tbody>
          {INJECTIONS.map((injection) => (
            <tr key={injection.id}>
              <td>
                <strong>{injection.name}</strong>
              </td>
              <td>{formatSigned(injection.red)}</td>
              <td>{formatSigned(injection.white)}</td>
              <td className="tiny">
                {injection.id === 'silver'
                  ? 'Needs at least 1 displayed red.'
                  : injection.id === 'gold'
                    ? 'Needs at least 2 displayed red.'
                    : injection.id === 'acid'
                      ? 'Needs at least 1 displayed red and 1 white.'
                      : injection.id === 'restore'
                        ? 'Adds 50 freshness points; also halves decay multiplier.'
                        : injection.id === 'preservative'
                          ? 'Stops future decay; no current skull change.'
                          : 'Always legal if unused and in stock.'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TwelveSkullExample() {
  let state: PreparationState = createQuickPreparation({
    signedRed: 4,
    signedWhite: 5,
    freshness: 100,
  })
  const steps: PreparationAction[] = [
    { type: 'applyInjection', injectionId: 'lye' },
    { type: 'applyInjection', injectionId: 'glue' },
    { type: 'applyInjection', injectionId: 'silver' },
    { type: 'applyInjection', injectionId: 'gold' },
    { type: 'extract', family: 'blood' },
    { type: 'extract', family: 'fat' },
  ]
  const rows: Array<{ label: string; red: number; white: number }> = []
  const initial = calculateCorpseMetrics(state.corpse)
  rows.push({ label: 'Starting corpse', red: initial.displayedRed, white: initial.totalWhite })
  for (const step of steps) {
    state = applyAction(state, step)
    const metrics = calculateCorpseMetrics(state.corpse)
    const label =
      step.type === 'applyInjection'
        ? `${INJECTION_BY_ID[step.injectionId].name} injection`
        : step.type === 'extract'
          ? `Remove ${PART_BY_FAMILY[step.family].name.toLowerCase()}`
          : 'Preparation step'
    rows.push({ label, red: metrics.displayedRed, white: metrics.totalWhite })
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Step</th>
            <th>Reported red</th>
            <th>Reported white</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td>{row.red}</td>
              <td>
                <strong>{row.white}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Perfect26Example() {
  let state = createAdvancedPreparation({
    parts: {
      skull: createOrgan({ family: 'skull', red: -1, white: 0 }),
      bone: createOrgan({ family: 'bone', red: 0, white: 0 }),
      flesh: createOrgan({ family: 'flesh', red: 0, white: 3 }),
      skin: createOrgan({ family: 'skin', red: -1, white: 3 }),
      blood: createOrgan({ family: 'blood', red: 1, white: 3 }),
      fat: createOrgan({ family: 'fat', red: 1, white: 3 }),
      heart: createOrgan({ family: 'heart', red: 0, white: 3 }),
      brain: createOrgan({ family: 'brain', red: 0, white: 3 }),
      intestines: createOrgan({ family: 'intestines', red: 2, white: 3 }),
    },
  })
  const rows: Array<{ label: string; red: number; white: number }> = []
  const initial = calculateCorpseMetrics(state.corpse)
  rows.push({ label: 'Enhanced assembly', red: initial.displayedRed, white: initial.totalWhite })
  for (const injectionId of ['lye', 'glue', 'silver', 'gold'] as const) {
    state = applyAction(state, { type: 'applyInjection', injectionId })
    const metrics = calculateCorpseMetrics(state.corpse)
    rows.push({
      label: `${INJECTION_BY_ID[injectionId].name} injection`,
      red: metrics.displayedRed,
      white: metrics.totalWhite,
    })
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Step</th>
            <th>Red</th>
            <th>White</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td>{row.red}</td>
              <td>
                <strong>{row.white}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EnhancementCostTable() {
  const rows = [
    { name: 'Blood', start: -1, cost: enhancementTotalCost(-1, 3) },
    { name: 'Fat', start: -1, cost: enhancementTotalCost(-1, 3) },
    { name: 'Flesh', start: 1, cost: enhancementTotalCost(1, 3) },
    { name: 'Skin', start: 1, cost: enhancementTotalCost(1, 3) },
    { name: 'Heart / brain / intestines', start: 0, cost: enhancementTotalCost(0, 3) },
  ]
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Part</th>
            <th>Typical white</th>
            <th>+3 target</th>
            <th>Total shards</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{formatSigned(row.start)}</td>
              <td>+3</td>
              <td>
                <strong>{row.cost}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DecorationCatalogTable() {
  const rows = [...DECORATIONS].sort((a, b) => a.type.localeCompare(b.type) || b.rating - a.rating)
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Decoration</th>
            <th>Type</th>
            <th>Rating</th>
            <th>DLC</th>
            <th>Technology</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((decoration) => (
            <tr key={decoration.id}>
              <td>
                <strong>{decoration.name}</strong>
              </td>
              <td>{decoration.type}</td>
              <td>+{decoration.rating}</td>
              <td>
                {decoration.dlc === 'base'
                  ? 'Base'
                  : decoration.dlc === 'gameOfCrone'
                    ? 'Game of Crone'
                    : 'Better Save Soul'}
              </td>
              <td className="tiny">{decoration.technology}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ZombieTable() {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Underlying white</th>
            <th>Efficiency</th>
            <th>Game display</th>
          </tr>
        </thead>
        <tbody>
          {[4, 8, 12, 16, 20, 26].map((white) => {
            const metrics = calculateZombieMetrics(
              createAdvancedPreparation({
                parts: {},
                unresolved: { red: 0, white },
              }).corpse,
            )
            return (
              <tr key={white}>
                <td>{white}</td>
                <td>
                  <strong>{metrics.efficiencyPercent}%</strong>
                </td>
                <td>{metrics.gameRoundedPercent}%</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function SermonExample() {
  const base = estimateSermon({
    graveyardRating: 50,
    churchRating: 40,
    prayerId: 'donations',
    quality: 'silver',
    moneyBonusPercent: 0,
    faithBonusPercent: 0,
  })
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Scenario</th>
            <th>Base donation</th>
            <th>Estimated donation</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Graveyard 50, Prayer for donations (silver)</td>
            <td>{formatCopper(base.baseDonationCopper)}</td>
            <td>
              <strong>{formatCopper(base.estimatedDonationCopper)}</strong>
            </td>
          </tr>
          <tr>
            <td>+10 graveyard rating, base only</td>
            <td>+30 copper</td>
            <td>+30 copper before multipliers</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function SourceList() {
  return (
    <div className="stack-sm">
      {SOURCES.map((source) => (
        <div className="subpanel" key={source.id}>
          <div className="row-between">
            <strong style={{ color: 'var(--parchment)' }}>{source.title}</strong>
            <Badge
              tone={
                source.kind === 'implementation'
                  ? 'green'
                  : source.kind === 'database'
                    ? 'gold'
                    : source.kind === 'wiki'
                      ? 'ivory'
                      : 'default'
              }
            >
              {source.kind}
            </Badge>
          </div>
          <p className="small muted" style={{ margin: '4px 0' }}>
            {source.note}
          </p>
          {source.url.startsWith('http') ? (
            <a className="tiny" href={source.url} target="_blank" rel="noreferrer">
              {source.url}
            </a>
          ) : (
            <span className="tiny faint">
              {source.url} · accessed {source.accessed}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'skulls',
    title: 'Red, white and green skulls',
    category: 'Fundamentals',
    summary: 'What each skull colour means, and why displayed counts hide signed balances.',
    keywords: ['red', 'white', 'green', 'signed', 'displayed', 'skull'],
    render: () => (
      <>
        <p>
          Every corpse is a sum of body parts, injections and surgical mistakes. The game shows only
          non-negative skull counts, but the internal balance can be negative. Never clamp an
          intermediate total to zero: hidden negative values change what Lye, Silver and Gold can
          do.
        </p>
        <Formula>displayedRed = max(0, signedRed){'\n'}totalWhite = max(0, signedWhite)</Formula>
        <ul>
          <li>
            <strong>Red skulls</strong> represent negative burial quality. Each visible red
            subtracts one grave rating.
          </li>
          <li>
            <strong>White skulls</strong> represent potential. A grave cannot contribute more than
            its usable white count.
          </li>
          <li>
            <strong>Green / lost white</strong> is decay for burial. It reduces usable white but
            does not change the underlying white balance for zombie efficiency.
          </li>
        </ul>
        <div className="callout">
          A corpse can show 0 red while signed red is −2. It is not secretly worth +2 points. Hidden
          negative red only avoids subtracting from decorations.
        </div>
        <p>
          The app always stores signed values and displays derived counts. Enable “Show signed skull
          balances” in Settings to see both.
        </p>
      </>
    ),
  },
  {
    id: 'burial',
    title: 'How burial scoring works',
    category: 'Fundamentals',
    summary: 'The verified grave formula, decoration ordering and worked examples.',
    keywords: ['grave rating', 'burial', 'decoration', 'score', 'formula'],
    render: () => (
      <>
        <p>
          A grave is limited by both its corpse and its decoration. The game computes decoration
          from the sum of condition-adjusted pieces, floors it, subtracts displayed red, and then
          caps the result at usable white:
        </p>
        <Formula>
          decoration = floor(headstone × condition + fence × condition + ring){'\n'}
          graveRating = min(usableWhite, decoration − displayedRed)
        </Formula>
        <h3>Worked 2-red, 5-white corpse</h3>
        <GraveScoringExample />
        <p>
          With 0 decoration the grave contributes −2. Two points cancel the red skulls and reach
          zero. Seven points reach +5, and anything beyond seven cannot help this corpse.
        </p>
        <h3>Condition is applied per piece</h3>
        <p>
          Each headstone or fence is rounded to one decimal after applying condition, then the
          pieces are summed. A +5 headstone at 30% and a +5 fence at 30% give 1.5 + 1.5 = 3.0
          decoration, which becomes 3. This matches the in-game assembly path, not a single combined
          multiplication.
        </p>
        <p>
          The optional Priestess’ Ring adds +1 when present. It is not part of the normal 26-point
          DLC maximum and should be treated as an extra.
        </p>
      </>
    ),
  },
  {
    id: 'waste',
    title: 'Why decorations can be wasted',
    category: 'Fundamentals',
    summary: 'The corpse and the decoration are two separate caps.',
    keywords: ['wasted', 'decoration', 'overbuild', 'cap', 'stone'],
    render: () => (
      <>
        <p>
          Decoration compensates for red skulls first, then activates white potential. Decoration
          beyond <span className="mono">displayedRed + usableWhite</span> has no effect on that
          grave.
        </p>
        <Formula>
          decorationNeeded = displayedRed + usableWhite{'\n'}
          unusedDecoration = max(0, floor(decoration) − decorationNeeded)
        </Formula>
        <p>
          A 2-red / 5-white corpse needs 7 decoration points for its full +5. Adding a 15-point
          sculpture wastes 8 points unless the corpse is replaced first. Conversely, replacing a
          weak corpse while expensive stones stay in place can unlock several points at once.
        </p>
        <div className="callout">
          Do not confuse the maximum decoration rating available with the maximum this corpse can
          use. The planner reports both.
        </div>
        <p>
          Decoration condition is repairable. If a strong grave is damaged, repair can be much
          cheaper than buying a stronger headstone.
        </p>
      </>
    ),
  },
  {
    id: 'autopsy',
    title: 'Autopsy reference',
    category: 'Preparation',
    summary: 'Signed contributions, removal deltas and the difference between the two.',
    keywords: ['autopsy', 'blood', 'fat', 'skin', 'flesh', 'skull', 'bone', 'organs'],
    render: () => (
      <>
        <p>
          Values below are the contribution while the part is inside the corpse. Removing a part
          subtracts that contribution. A standard blood part is +1 red / −1 white inside; removing
          it therefore changes the corpse by −1 red / +1 white.
        </p>
        <AutopsyTable />
        <h3>Important organs</h3>
        <p>
          Heart, brain and intestines have hidden variable values until the Cultist perk reveals
          them. Their valid generated values are not every mathematically possible pair; examples
          include −2 red / +3 white, 0 / +3, +2 / +3 and +2 / 0. The app accepts exact inspected
          values but does not claim to generate every possible organ.
        </p>
        <p>
          A typical dark organ contributes +4 red / +1 white. Dark organs are fixed, not
          enhanceable, and should be represented separately from surgical mistakes.
        </p>
        <h3>Surgical mistakes</h3>
        <p>
          A mistake adds +1 red and −1 white and is not an extractable organ. The simulator lets you
          record an existing mistake, but it never predicts a random failure as a guaranteed event.
        </p>
      </>
    ),
  },
  {
    id: 'embalming',
    title: 'Embalming and legal order',
    category: 'Embalming & organs',
    summary: 'All eight injections, one-use rules and why operation order matters.',
    keywords: [
      'lye',
      'glue',
      'silver',
      'gold',
      'dark',
      'acid',
      'restore',
      'preservative',
      'injection',
    ],
    render: () => (
      <>
        <p>
          Each injection type can be used only once on a corpse. An injection that removes skulls is
          refused if the corpse does not currently display enough of that colour. This check happens
          immediately before the injection; the order can make an otherwise illegal plan legal.
        </p>
        <InjectionTable />
        <h3>Order example</h3>
        <p>
          Start 1 red / 2 white. Gold needs two red and is illegal. Lye makes it 2 red / 3 white;
          Gold becomes legal and produces 0 red / 5 white. Extracting fat then produces 0 red / 6
          white. Putting Gold first would fail even though the final arithmetic could look the same.
        </p>
        <div className="callout">
          Autopsy can push signed balances below zero. It does not need the same displayed-skull
          precondition as a negative injection.
        </div>
        <p>
          Restore and Preservative do not change current skulls. Restore adds 50 freshness points
          (clamped at 100) and halves the remaining decay multiplier. Preservative sets the decay
          multiplier to zero. The old flavour text “reduces decay by 50%” conflicts with the +50
          point behaviour; see the uncertainty notes.
        </p>
      </>
    ),
  },
  {
    id: 'negative',
    title: 'Hidden negative skull balances',
    category: 'Fundamentals',
    summary: 'Why zero displayed red does not always mean zero red internally.',
    keywords: ['negative', 'hidden', 'signed', 'lye', 'gold', 'clamp'],
    render: () => (
      <>
        <p>
          Removing a part subtracts its contribution even if the visible total is already zero. A
          corpse can therefore store signed red or white below zero while the HUD shows none.
        </p>
        <p>
          Example: signed red is −2, displayed red is 0. Applying Lye changes signed red to −1, but
          still displays 0. It does not create a positive grave point.
        </p>
        <p>
          Gold and Silver requirements use the displayed red count, not signed red. A hidden −2
          cannot enable Gold; Lye, Dark, red-heavy parts or temporary reinsertion may.
        </p>
        <div className="callout">
          The engine preserves signed balances through every transition. It only clamps when
          deriving the displayed counts and the usable burial white total.
        </div>
      </>
    ),
  },
  {
    id: 'early-game',
    title: 'Early-game corpse preparation',
    category: 'Strategy',
    summary: 'Cheap improvements before embalming and advanced stones.',
    keywords: ['early game', 'beginner', 'blood', 'fat', 'strategy'],
    render: () => (
      <>
        <p>
          In the early game, removing standard blood and fat is usually the best improvement per
          resource because each swaps one red for one white. Aim for roughly four to six usable
          white skulls with no visible red when practical.
        </p>
        <ul>
          <li>
            Keep freshness above 90% if possible; below that, burial loses whites and resurrection
            is blocked.
          </li>
          <li>Do not spend rare injections chasing quality your current decorations cannot use.</li>
          <li>Save useful important organs for later transplantation rather than burying them.</li>
          <li>Repair damaged grave decorations before buying unnecessary upgrades.</li>
        </ul>
        <p>
          A simple no-injection baseline is to remove blood and fat, then use the strongest
          affordable headstone and fence. The planner will show whether extra decoration is actually
          doing anything.
        </p>
      </>
    ),
  },
  {
    id: 'keep-blood-fat',
    title: 'When not to remove blood and fat',
    category: 'Strategy',
    summary: 'Endgame enhancement, temporary removal and zombie-only decisions.',
    keywords: ['blood', 'fat', 'enhance', 'keep', 'endgame', 'remove'],
    render: () => (
      <>
        <p>
          “Remove blood and fat” is an early-game rule of thumb, not a universal endgame recipe.
          With Better Save Soul, enhanced blood and fat can each contribute +3 white. Permanently
          removing them would throw that potential away.
        </p>
        <ul>
          <li>
            For a 26-white burial corpse, enhance and reinsert blood, fat, flesh, skin, heart, brain
            and intestines.
          </li>
          <li>
            For zombies, red skulls do not matter. Removing blood or fat can still add white, but
            expensive injections may be wasted if the task is transport.
          </li>
          <li>
            Temporarily removing a red-heavy part can make Silver or Gold legal, then reinsert it if
            its white contribution is valuable.
          </li>
          <li>If a corpse is only being cremated or discarded, harvest useful parts and stop.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'organs',
    title: 'Organ selection and the Cultist perk',
    category: 'Embalming & organs',
    summary: 'How to evaluate important organs and dark variants.',
    keywords: ['heart', 'brain', 'intestines', 'cultist', 'dark organ', 'transplant'],
    render: () => (
      <>
        <p>
          Heart, brain and intestines are not fixed. Until the Cultist perk is unlocked, their
          values are hidden. Once visible, compare both colours together:
        </p>
        <ul>
          <li>High white with negative red is excellent for burial and zombies.</li>
          <li>
            High white with positive red can be useful as zombie material or as a temporary source
            of red for Gold.
          </li>
          <li>
            Low white with high red is usually a candidate for removal unless it enables an
            injection.
          </li>
          <li>Dark organs are fixed and cannot be enhanced. Treat their +4 red as a real cost.</li>
        </ul>
        <div className="callout">
          The app does not invent organ values. Enter what you inspect, or use a preset that is
          explicitly hypothetical.
        </div>
        <p>
          In the Organ Workshop, each family slot can hold only one organ. Extracting a part puts it
          on the tray; inserting it reverses the change. A stored organ cannot simultaneously exist
          in another corpse.
        </p>
      </>
    ),
  },
  {
    id: 'decay',
    title: 'Decomposition, restoration and preservation',
    category: 'Preparation',
    summary: 'The exact freshness thresholds used for burial and resurrection.',
    keywords: ['freshness', 'decay', 'green', 'restore', 'preservative', '90'],
    render: () => (
      <>
        <p>
          The game rounds freshness upward, treats values above 90 as fully fresh, then floors the
          white total by freshness. This is a proportional rule, not a flat “minus one skull per
          10%”.
        </p>
        <Formula>
          rounded = ceil(freshness%){'\n'}
          effective = rounded &gt; 90 ? 100 : rounded{'\n'}
          usableWhite = floor(totalWhite × effective / 100)
        </Formula>
        <FreshnessExample />
        <h3>Resurrection threshold</h3>
        <p>
          Resurrection eligibility uses raw freshness and requires at least 90%. This is separate
          from burial decay. A 50%-fresh corpse may have low usable burial white but can never be
          resurrected; a 95%-fresh corpse is eligible even though burial treats it as 100%.
        </p>
        <h3>Restore and Preservative</h3>
        <p>
          Restore adds 50 freshness points, capped at 100, and halves the remaining decay
          multiplier. Preservative stops future decay. The planner does not predict exact
          time-dependent decay because workstation and location modifiers are not fully verified.
        </p>
        <div className="callout">
          Manual green-skull entry overrides the burial decay calculation. It does not increase the
          white total or change resurrection eligibility.
        </div>
      </>
    ),
  },
  {
    id: 'twelve',
    title: 'Creating a 12-white-skull corpse',
    category: 'Endgame',
    summary: 'The canonical base-game sequence, generated by the same engine as the calculator.',
    keywords: ['12 skull', 'twelve', 'lye', 'glue', 'silver', 'gold', 'blood', 'fat'],
    render: () => (
      <>
        <p>
          The standard 4-red / 5-white candidate can reach 0 red / 12 white with four beneficial
          injections and two extractions. This is one legal executable sequence, not the only one.
        </p>
        <TwelveSkullExample />
        <p>
          The four injections contribute net −2 red / +5 white. Removing blood and fat contributes
          another −2 red / +2 white. The sequence must respect intermediate legality: Gold cannot be
          applied before enough displayed red exists.
        </p>
      </>
    ),
  },
  {
    id: 'sixteen',
    title: 'Creating a 16-white-skull corpse',
    category: 'Endgame',
    summary: 'Game of Crone preparation with exact important organs.',
    keywords: ['16 skull', 'sixteen', 'game of crone', 'important organs'],
    render: () => (
      <>
        <p>
          Game of Crone raises meaningful decoration capacity to 16. A practical target is an
          assembly with 4 red / 9 white before the four beneficial injections, then Lye, Glue,
          Silver, Gold, and removal of blood and fat.
        </p>
        <ul>
          <li>Choose heart, brain and intestines to reach a combined 4 red / 9 white.</li>
          <li>If you are short on red, use Dark or temporary parts to enable Silver and Gold.</li>
          <li>
            With 4 red / 9 white: Lye → 5/10, Glue → 5/11, Silver → 4/12, Gold → 2/14, remove blood
            → 1/15, remove fat → 0/16.
          </li>
          <li>
            Use 16-point decorations (9 headstone + 7 fence at the GoC tier) to actually realise it.
          </li>
        </ul>
        <p>
          Exact organ combinations vary. The app’s Advanced mode accepts them rather than pretending
          one recipe is universal.
        </p>
      </>
    ),
  },
  {
    id: 'twenty-six',
    title: 'Creating a 26-white-skull corpse',
    category: 'Endgame',
    summary: 'Seven enhanced parts plus embalming, with a legal injection order.',
    keywords: ['26 skull', 'perfect', 'better save soul', 'sin shard'],
    render: () => (
      <>
        <p>
          Seven parts enhanced to +3 white provide 21 white before embalming: flesh, skin, blood,
          fat, heart, brain and intestines. The four beneficial injections add another 5. The target
          assembly has 2 red / 21 white, so the standard sequence can finish at 0 red / 26 white.
        </p>
        <Perfect26Example />
        <p>
          A 0-red assembly cannot take Gold directly. A Dark injection, temporary red-heavy organ or
          organ removal/reinsertion can create the required red. The optimizer searches these legal
          routes by actual state, not by a hardcoded recipe.
        </p>
        <p>
          Do not permanently remove enhanced blood and fat. Reinsert them before the final
          injections; the calculator can model temporary extraction and reinsertion.
        </p>
      </>
    ),
  },
  {
    id: 'enhancement',
    title: 'Better Save Soul organ enhancement',
    category: 'Endgame',
    summary: 'Eligible parts, the exact step cost and red versus white enhancement.',
    keywords: ['better save soul', 'sin shard', 'enhance', 'organ workbench', 'cost'],
    render: () => (
      <>
        <p>
          Eligible extracted organs can be enhanced with Sin Shards. Each step raises the selected
          colour by one, up to +3. The step cost is:
        </p>
        <Formula>cost = max(0, current value of selected colour) + 2</Formula>
        <p>
          Negative values are treated as zero for cost. Blood from −1 white to +3 costs 2 + 2 + 3 +
          4 = 11 shards. Flesh from +1 to +3 costs 3 + 4 = 7.
        </p>
        <EnhancementCostTable />
        <p>
          Skull, bone, dark organs and surgical mistakes cannot be enhanced. The seven enhanceable
          families are blood, fat, flesh, skin, heart, brain and intestines.
        </p>
        <h3>Red enhancement</h3>
        <p>
          Red can also be raised toward +3. That is occasionally useful for enabling injections, but
          negative red is usually more valuable for burial. Do not spend shards to make a good organ
          worse unless the sequence requires a specific threshold.
        </p>
        <div className="callout">
          The game’s UI applies enhancement on the preparation tray. The app enforces that flow:
          extract or select a tray organ, enhance, then insert.
        </div>
      </>
    ),
  },
  {
    id: 'sin-shards',
    title: 'Sin Shard optimisation',
    category: 'Endgame',
    summary: 'Where shards produce the largest burial improvement, and where not to spend them.',
    keywords: ['sin shard', 'optimize', 'cost', '36', 'enhance'],
    render: () => (
      <>
        <p>
          Perfecting the four standard white-relevant parts typically costs 36 Sin Shards (11 + 11 +
          7 + 7). Important organs may already have useful white values, saving shards.
        </p>
        <ul>
          <li>
            Raise an organ only to the target the corpse actually needs; Decoration cap and zombie
            role matter.
          </li>
          <li>Do not enhance skulls, bones or dark organs; the game does not allow it.</li>
          <li>
            For burial, white is usually worth more than moving red, unless the red blocks
            Gold/Silver.
          </li>
          <li>
            For zombies, only white matters. A high-red corpse can still be an excellent worker.
          </li>
          <li>If a corpse will be cremated, harvest parts and stop; do not enhance the body.</li>
        </ul>
        <p>
          The optimizer treats shard spending as a relative cost. The user-editable cost weights are
          not verified coin prices.
        </p>
      </>
    ),
  },
  {
    id: 'decorations',
    title: 'Grave decoration catalog',
    category: 'Graveyard & income',
    summary: 'Headstones, fences, ratings, technology and DLC requirements.',
    keywords: ['headstone', 'fence', 'decoration', 'catalog', 'marble'],
    render: () => (
      <>
        <p>
          Decoration capacity depends on the DLC and on which technologies you have actually
          unlocked. The calculator uses the decoration set checked in Settings.
        </p>
        <div className="table-wrap" style={{ marginBottom: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Tier</th>
                <th>Headstone</th>
                <th>Fence</th>
                <th>Combined</th>
              </tr>
            </thead>
            <tbody>
              {DLC_DECORATION_MAXIMA.map((tier) => (
                <tr key={tier.id}>
                  <td>{tier.label}</td>
                  <td>{tier.headstone}</td>
                  <td>{tier.fence}</td>
                  <td>
                    <strong>{tier.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DecorationCatalogTable />
        <p>
          Crafting ingredients are recorded in the app’s data catalog where the wiki page supplied
          them, but they are not used by the optimizer. Repairing damaged decorations can be far
          cheaper than replacing them.
        </p>
      </>
    ),
  },
  {
    id: 'zombies',
    title: 'Zombie efficiency',
    category: 'Zombies',
    summary: 'Underlying white only, plus freshness eligibility and production time.',
    keywords: ['zombie', 'efficiency', 'resurrection', 'white', 'work'],
    render: () => (
      <>
        <p>Zombie work efficiency is based on underlying white skulls, not burial decay:</p>
        <Formula>
          efficiency = max(1, totalWhite) / 40{'\n'}
          displayedPercent = round(efficiency × 100)
        </Formula>
        <ZombieTable />
        <ul>
          <li>Red skulls do not reduce efficiency.</li>
          <li>
            Freshness does not reduce efficiency, but raw freshness must be at least 90% to
            resurrect.
          </li>
          <li>The game rounds the displayed percentage; the internal coefficient is fractional.</li>
          <li>
            Transport speed is not affected by worker efficiency, so porters need no injections.
          </li>
        </ul>
        <p>
          Production time is roughly inversely proportional for efficiency-based stations: a 10%
          zombie takes ten times as long as the player. Do not assume every task follows that
          coefficient.
        </p>
      </>
    ),
  },
  {
    id: 'sermon',
    title: 'Sermon donations and income',
    category: 'Graveyard & income',
    summary: 'The 3-copper base rate, prayer modifiers and honest limits.',
    keywords: ['sermon', 'donation', 'money', 'copper', 'church', 'prayer'],
    render: () => (
      <>
        <p>
          A successful sermon generates base donations of 3 copper per graveyard rating. Prayer
          quality can add money and faith modifiers.
        </p>
        <Formula>
          baseDonationCopper = max(0, graveyardRating × 3){'\n'}
          estimate = floor(baseDonationCopper × (1 + prayerMoney + perkMoney))
        </Formula>
        <SermonExample />
        <p>
          Church quality affects attendance, faith and the chance of prayer success. The planner
          shows the prayer’s required church quality, but does not yet model failure chance or every
          perk/rounding interaction.
        </p>
        <div className="callout">
          Expensive endgame decorations can cost far more than the extra sermon income they
          generate. Optimise for the graveyard total you want, not only for copper.
        </div>
      </>
    ),
  },
  {
    id: 'cremation',
    title: 'Cremation versus burial',
    category: 'Strategy',
    summary: 'When a corpse is worth more as ash, salt and a certificate than as a grave.',
    keywords: ['cremation', 'burn', 'burial', 'resources', 'negative', 'certificate'],
    render: () => (
      <>
        <p>
          Cremation avoids placing a poor corpse in a valuable plot and returns a burial certificate
          plus salt and ash. It is usually better than a negative grave unless the corpse has high
          white potential.
        </p>
        <ul>
          <li>
            Bury corpses that improve the graveyard or whose decorations are already in place.
          </li>
          <li>Cremate negative or low-white corpses if you do not need their parts.</li>
          <li>Resurrect high-white corpses for labour if freshness is at least 90%.</li>
          <li>Harvest valuable organs first; the remaining body can still be cremated.</li>
        </ul>
        <p>
          The app never assumes cremation materials are a fixed formula beyond the general
          salt/ash/certificate description; those are not part of the burial score.
        </p>
      </>
    ),
  },
  {
    id: 'dlc',
    title: 'DLC and version differences',
    category: 'Reference',
    summary: 'What each DLC changes, including Breaking Dead availability.',
    keywords: [
      'dlc',
      'breaking dead',
      'stranger sins',
      'game of crone',
      'better save soul',
      'version',
    ],
    render: () => (
      <>
        <p>
          This companion targets the original Graveyard Keeper and its DLCs, not a sequel. The
          calculator uses capabilities rather than one arbitrary difficulty switch.
        </p>
        <ul>
          <li>
            <strong>Breaking Dead</strong>: zombies, resurrection and work efficiency. It is
            commonly included by default in current editions; disable it if your install truly lacks
            it.
          </li>
          <li>
            <strong>Stranger Sins</strong>: tavern/story content. It does not change the verified
            corpse formulas, but it is tracked for completeness.
          </li>
          <li>
            <strong>Game of Crone</strong>: advanced gravestones and fences, raising the useful cap
            to 16.
          </li>
          <li>
            <strong>Better Save Soul</strong>: Sin Shards, organ enhancement and 26-point decoration
            caps. This is the only path to a normal 26-white corpse.
          </li>
        </ul>
        <p>
          The local implementation evidence came from version 1.405. Older guides may describe
          different rounding or older decoration limits.
        </p>
      </>
    ),
  },
  {
    id: 'strategy',
    title: 'Strategy by game stage',
    category: 'Strategy',
    summary: 'Practical priorities for early, mid, late and poor corpses.',
    keywords: ['strategy', 'early', 'mid', 'late', 'poor', 'zombie'],
    render: () => (
      <>
        <h3>Early game</h3>
        <p>
          Remove blood and fat. Keep a few white skulls, avoid visible red, and do not spend
          resources beyond your decoration technology. Repair what you already own.
        </p>
        <h3>Mid game</h3>
        <p>
          Use Lye, Glue, Silver and Gold. Preserve red long enough to make Silver/Gold legal. Keep
          excellent important organs for transplantation. Start matching decoration capacity to
          corpse potential.
        </p>
        <h3>Endgame</h3>
        <p>
          Build enhanced 26-white assemblies only when Better Save Soul is enabled and you have the
          26-point decorations. Optimize Sin Shard spend. For zombies, target white and ignore red;
          for burials, keep red at zero and decoration matched to usable white.
        </p>
        <h3>Poor corpses</h3>
        <p>
          Harvest useful parts and cremate or use for a zombie. A red-heavy corpse can be a good
          worker. Do not put a negative grave in a plot unless you plan to fix it immediately.
        </p>
        <div className="callout">
          These are recommendations, not hardcoded game rules. The calculator never prevents you
          from choosing a different trade-off.
        </div>
      </>
    ),
  },
  {
    id: 'uncertainties',
    title: 'Known uncertainties and disagreements',
    category: 'Reference',
    summary: 'What is verified, what is corroborated and what remains uncertain.',
    keywords: ['uncertainty', 'research', 'disagreement', 'version', 'sources'],
    render: () => (
      <>
        <p>
          Accuracy is prioritised over pretending every community statement is equally reliable.
        </p>
        <ul>
          <li>
            <strong>Verified from game assembly</strong>: freshness rounding/cap, floor(white ×
            freshness), grave min(floor(decoration) − red, usable white), zombie white/40, 90%
            resurrection threshold, one decimal condition quality per piece.
          </li>
          <li>
            <strong>Corroborated by modern database and wiki</strong>: injection effects, organ
            enhancement step costs, decoration ratings and DLC maxima, 26-white assembly.
          </li>
          <li>
            <strong>Conflicting</strong>: Restore is described as “+50 freshness” by the detailed
            database and a player test, while the old flavour text says “reduces decay by 50%”. The
            app implements +50 points and halving the remaining decay multiplier.
          </li>
          <li>
            <strong>Not fully modelled</strong>: exact sermon failure chance and rounding, random
            important-organ generation probabilities, exact time-dependent decay, Priestess’ Ring
            edge cases, surgical failure perk probabilities, and every DLC story exception.
          </li>
        </ul>
        <p>
          The community spreadsheet supplied with the project is an older “Bad/Good” ordering
          checklist. It does not model signed negatives, proportional freshness or Better Save Soul.
          It was read but is not treated as authoritative.
        </p>
      </>
    ),
  },
  {
    id: 'sources',
    title: 'Research sources',
    category: 'Reference',
    summary: 'Implementation evidence, databases, wiki pages and community guides used.',
    keywords: ['sources', 'research', 'links', 'wiki', 'database'],
    render: () => (
      <>
        <p>
          These sources were used as starting points. The game build itself has priority when
          sources disagree. Links open external pages; the app does not depend on them at runtime.
        </p>
        <SourceList />
      </>
    ),
  },
]

export const KNOWLEDGE_CATEGORIES = [
  'Fundamentals',
  'Preparation',
  'Embalming & organs',
  'Endgame',
  'Graveyard & income',
  'Zombies',
  'Strategy',
  'Reference',
]
