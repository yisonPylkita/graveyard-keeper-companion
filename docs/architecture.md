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
| Styling     | Original CSS; system sans-serif typography          |
| Icons       | Lucide React plus original SVG skull art            |
| Tests       | Vitest for the domain, Playwright for browser flows |
| Persistence | `localStorage`                                      |
| Offline     | Small service worker                                |

## Structure

```text
src/
  App.tsx                    renders the single corpse-processing page
  main.tsx                   React entry and service-worker registration
  simple/
    SimpleCorpseApp.tsx      page, inputs, body parts, injections, plan presentation
    simple.css               single-page visual system and responsive rules
  components/
    SkullIcon.tsx            original SVG skull and brand mark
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
2. Changing a count, freshness, body-part state or injection availability updates state.
3. A deferred value keeps number typing responsive.
4. `computePlan` builds a quick-mode corpse with the visible counts, current standard-part presence and current injection stock.
5. Injections are off by default, so the first search uses organ removal only. Enabling the master switch supplies stock only for the individual injection types that are checked.
6. The optimizer searches for the highest max grave rating using the selected decoration capacity.
7. The page displays:
   - editable current corpse,
   - optimized red/white counts,
   - max grave rating and zombie efficiency,
   - body parts with quality effects and Remove/Restore controls,
   - inline injection controls,
   - ordered steps with per-step counts,
   - white gain, injections and red skulls removed,
   - copy-plan action.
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

- Full, unmodified corpse assumed.
- `allowInsertions` is false; no temporary organ replacement loop in the simple UI.
- Organ enhancement is not exposed; the UI always sends zero Sin Shards.
- Injections are disabled by default. The UI passes zero stock for every injection until the master switch and individual injection checkboxes allow them.
- The UI optimises burial quality; zombie efficiency is shown for the resulting corpse.
- Step reordering: if a plan contains only injections and extractions, the UI tests a canonical injection-first order against the initial corpse. If legal and it reaches the same final counts, that familiar order is displayed. Otherwise the search order is kept.

## State and persistence

`localStorage` key: `gkc:simple-v1`.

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
  removedParts: OrganFamily[]
}
```

Values are sanitised on load; invalid data falls back to defaults. Removing a body part changes the stored skull counts and part list; editing the counts directly resets the part list to all present. There is no import/export or multi-save UI.

## Search and performance

- Uniform-cost search over legal operations.
- State includes signed part totals, tray, injections and freshness.
- Deduplication prevents reversible loops.
- Search limits protect the UI.
- Results report optimal or best-found status in the page.
- A theoretical upper-bound certificate can prove optimality even when a search limit is reached. See `docs/optimization.md`.

## Styling

- Single column, large cards, muted forest/charcoal palette.
- Responsive two-column cards on desktop, stacked on mobile.
- All controls use native form elements for keyboard support.
- Skull colors also have screen-reader labels; the plan uses text names and counts.
- No remote assets or fonts.
- Reduced-motion preference disables transitions.

## Deployment

- Vite `base` is `/graveyard-keeper-companion/`.
- One HTML entry; no routing or server rewrites.
- GitHub Actions workflow runs typecheck, lint, unit tests, build and Pages deployment.
- Service worker caches the app shell and assets after first load for optional offline use.

## Verification

- 83 domain tests across grave scoring, freshness, signed arithmetic, autopsy, embalming, enhancement, zombies and optimization.
- 14 Playwright runs covering the organ-only default, body-part removal/restoration, enabling/disabling injections, recalculations, persistence, clipboard, mobile layout and console errors.
- Game implementation evidence is recorded in `docs/game-mechanics.md`.
