# Architecture

## Goals

- One focused screen for corpse processing.
- Immediate feedback after changing corpse counts or settings.
- Accurate, tested calculations with no backend.
- Static GitHub Pages deployment with no runtime services.
- Small codebase and fast startup.

## Stack

| Concern     | Choice                                              |
| ----------- | --------------------------------------------------- |
| UI          | React 19                                            |
| Build       | Vite 8                                              |
| Language    | TypeScript 6 strict                                 |
| Styling     | Original parchment/ledger CSS design system         |
| Icons       | Original SVG skull, organ, potion and ledger art    |
| Tests       | Vitest for the domain, Playwright for browser flows |
| Persistence | `localStorage`                                      |
| Offline     | Small service worker                                |

## Structure

```text
src/
  App.tsx                    renders the single corpse-processing page
  main.tsx                   React entry and service-worker registration
  simple/
    SimpleCorpseApp.tsx      ledger page, inputs, body parts, injections, plan presentation
    ledger-art.tsx           original church, organ, injection and ornament SVG art
    simple.css               parchment ledger visual system and responsive rules
    fonts/                   self-hosted Alegreya and Cinzel woff2 files
    textures/                original parchment grain and ledger seal SVGs
  components/
    SkullIcon.tsx            original SVG skull art
  data/
    parts.ts                 body parts, injections, defaults, costs
    decorations.ts           decoration tiers and catalog
  domain/
    corpse.ts                signed skull totals and freshness
    actions.ts               legal action validation/application
    enhancement.ts           Sin Shard enhancement costs
    graveyard.ts             grave rating formula
    zombies.ts               zombie efficiency
    optimization.ts          legal-state preparation search
    types.ts, utils.ts
  test/setup.ts
```

## User flow

1. Inputs start at 4 red / 5 white / 100% fresh.
2. Changing a count, freshness, removal permission or injection availability updates state.
3. A deferred value keeps number typing responsive.
4. `computePlan` builds a quick-mode corpse with the visible counts, the current removal permission list and current injection stock.
5. Injections are off by default, so the first search uses organ removal only. Enabling the master switch supplies stock only for the individual injection types that are checked.
6. The optimizer searches for the highest max grave rating using the selected decoration capacity.
7. The page displays:
   - editable current corpse and freshness,
   - optimized red/white counts and ledger forecast,
   - body parts with removal effects and Allow controls,
   - an In plan marker on parts the generated sequence removes,
   - inline injection controls,
   - ordered steps with per-step counts,
   - white gain, injections and red skulls removed,
   - decoration tier and copy-plan action.
8. Inputs and state are saved to `localStorage` on change.

The page computes synchronously with a small search budget. The standard case is 4,096 states and roughly 80ms locally, so no network or loading state is needed. A deferred render is used for typing smoothness.

## Calculation rules

The domain is the source of truth:

```text
displayedRed = max(0, signedRed)
totalWhite = max(0, signedWhite)
usableWhite = floor(totalWhite × effectiveFreshness / 100)
graveRating = min(usableWhite, floor(decoration) − displayedRed)
zombieEfficiency = max(1, totalWhite) / 40
```

Injection legality is checked against the state immediately before each step. The optimizer only returns plans that pass the same validation used by the manual rules.

## Simple mode constraints

- Full, unmodified corpse assumed. Body-part controls are permissions, not physical removals applied to the input counts.
- Each Allow control includes that part in the planner’s body representation. Unchecked parts are unavailable for extraction, and their contribution remains in the unresolved skull balance so it is never deducted twice.
- No restore workflow exists. Changing a permission only changes future planning options.
- `allowInsertions` is false; no temporary organ replacement loop in the simple UI.
- Organ enhancement is not exposed; the UI always sends zero Sin Shards.
- Injections are disabled by default. The UI passes zero stock for every injection until the master switch and individual injection checkboxes allow them.
- The UI optimises burial quality; zombie efficiency is shown for the resulting corpse.
- Step reordering: if a plan contains only injections and extractions, the UI tests a canonical injection-first order against the initial corpse. If legal and it reaches the same final counts, that familiar order is displayed. Otherwise the search order is kept.

## State and persistence

`localStorage` key: `gkc:keeper-ledger-v1`.

Stored shape:

```ts
{
  version: 1,
  input: { red, white, freshness },
  settings: {
    capacity: 12 | 16 | 26,
    injectionsEnabled: boolean,
    available: Record<InjectionId, boolean>
  },
  allowedRemovals: OrganFamily[]
}
```

Values are sanitised on load; invalid data falls back to defaults. The permission list is stored in canonical body-part order. The entered skull counts stay intact regardless of which removal permissions are checked. There is no import/export or multi-save UI.

## Search and performance

- Uniform-cost search over legal operations.
- State includes signed part totals, tray, injections and freshness.
- Deduplication prevents reversible loops.
- Search limits protect the UI.
- Results report optimal or best-found status in the page.
- A theoretical upper-bound certificate can prove optimality even when a search limit is reached. See `docs/optimization.md`.

## Styling

- Keeper’s Ledger concept: aged wood surround, warm parchment, bronze rules, forest-green title bars and cream display lettering.
- Self-hosted Alegreya for body text and Cinzel for headings.
- Reusable parchment grain, corner flourishes and a faint ledger seal are original SVG/CSS assets, never a flattened mockup.
- Responsive summary band: four-part desktop comparison, wrapped forecast on tablet, vertical ledger on mobile.
- A height-aware desktop density keeps the complete workflow visible at a 1280×900 laptop viewport.
- All controls use native form elements with visible focus states and overlaid labels for custom theming.
- Skull colors also carry signs and screen-reader labels; the plan uses text names and counts.
- No remote assets or fonts.
- Reduced-motion preference disables transitions and the updating pulse.

## Deployment

- Vite `base` is `/graveyard-keeper-companion/`.
- One HTML entry; no routing or server rewrites.
- GitHub Actions workflow runs typecheck, lint, unit tests, build and Pages deployment.
- Service worker caches the app shell and assets after first load for optional offline use.

## Verification

- 83 domain tests across grave scoring, freshness, signed arithmetic, autopsy, embalming, enhancement, zombies and optimization.
- 18 Playwright runs covering the organ-only default, permission-only body-part controls, enabling/disabling injections, recalculations, persistence, decoration ceilings, clipboard, short-laptop fit, narrow layouts and console errors.
- Game implementation evidence is recorded in `docs/game-mechanics.md`.
