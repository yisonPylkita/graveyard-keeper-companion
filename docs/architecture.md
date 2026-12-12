# Architecture

## Goals

- Static, frontend-only deployment on GitHub Pages.
- Correct calculations first; UI polish second but still product-quality.
- Pure domain logic testable without a browser.
- Responsive desktop/tablet/mobile use alongside the running game.
- No remote runtime dependencies, analytics, authentication or paid services.
- Local persistence that fails safely when storage is unavailable or corrupted.

## Stack

| Concern     | Choice                                   | Reason                                                                         |
| ----------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| UI          | React 19                                 | Familiar component model, strong ecosystem, no server requirement.             |
| Build       | Vite 8                                   | Fast static builds and worker bundling.                                        |
| Language    | TypeScript 6 strict                      | Type safety across domain and UI.                                              |
| Styling     | Original CSS design system               | Small bundle, full control of the dark medieval theme, no large UI dependency. |
| Icons       | Lucide React                             | Lightweight, consistent icons; original SVG skull art is local.                |
| Unit tests  | Vitest + jsdom                           | Fast domain tests and light component environment.                             |
| E2E         | Playwright + local Chrome                | Real browser flows without downloading a separate browser binary.              |
| Lint/format | ESLint 10 + typescript-eslint + Prettier | Consistent maintainable code.                                                  |
| Offline     | Small hand-written service worker        | Optional shell/asset cache without adding a PWA build dependency.              |

## Directory map

```text
src/
  App.tsx                 app shell, hash navigation, share-link bootstrap
  main.tsx                React entry and service-worker registration
  styles.css              design tokens, layout, components, responsive rules
  components/
    SkullIcon.tsx         original SVG skull and brand mark
    SkullRow.tsx          accessible skull groups
    ui.tsx                fields, buttons, stats, modal, notices
  data/
    parts.ts              body parts, injections, defaults
    decorations.ts        complete headstone/fence catalog
    graveyard.ts          non-grave contributions, source references
  domain/
    types.ts              shared domain types
    corpse.ts             signed totals, freshness, factories
    actions.ts            action validation/application, costs
    enhancement.ts        Sin Shard eligibility and cost
    graveyard.ts          grave scoring, decoration maxima
    zombies.ts            efficiency and production time
    sermon.ts             donation estimate and currency
    optimization.ts       action search, plans, certification
  features/
    calculator/           inputs, overview, simulator, optimizer, saved corpses
    organs/               Organ Workshop
    graveyard/            planner and grave editor
    zombies/              zombie comparison
    knowledge/            searchable articles and generated examples
    settings/             DLC, unlocks, stock, backups, reset
  hooks/
    useHashRoute.ts       hash-only navigation
    useOptimizer.ts       worker lifecycle, progress, cancellation
  state/
    types.ts              persisted/session state shapes
    sessions.ts           session factories and undo/redo helpers
    graveyard.ts          saved-grave computations and recommendations
    presets.ts            default settings and loadable presets
    AppProvider.tsx       state mutations, persistence, import/export
    AppContext.ts         context value contract
    useApp.ts             typed context hook
  storage/
    storage.ts            schema sanitation, migration, localStorage, share tokens
  workers/
    optimizer.worker.ts   off-main-thread optimizer
  test/
    setup.ts              jest-dom setup
```

## Domain model

```text
PreparationState
  corpse: CorpseState
    parts: family -> Organ (or absent)
    unresolved: SkullBalance        quick-mode aggregate of important organs
    injections: InjectionId[]
    surgicalMistakes: number
    freshness: 0..100
    preserved: boolean
    decayMultiplier: number
    greenSkullsOverride: number | null
  tray: Organ[]                     extracted/spare organs in this simulation
  resources: { injections, sinShards }
```

`calculateSignedSkulls` is the single source of truth. Displayed red, total white, usable white and green/lost values are derived functions. Actions are pure:

```text
validateAction(state, action, options) -> { valid, reason, warnings }
applyAction(state, action, options)    -> next state
```

No UI code re-implements a formula. Worked examples in the Knowledge Base and tests call the same domain functions.

## State and persistence

- The app uses a React context provider with immutable state updates.
- `CalculatorSession` stores the starting baseline, current preparation, history snapshots, log entries, decorations, intent and mode.
- `WorkshopSession` stores the current exact assembly, storage inventory and a compact undo history.
- Saved corpses contain the full preparation session; saved graves store the corpse signature and decoration configuration; zombies store only the numbers needed for efficiency.
- `localStorage` key: `gkc:state:v1`.
- Every load is sanitised. Invalid preparation data falls back to a fresh calculator; unknown decorations/IDs are filtered; numeric values are clamped.
- Corrupted JSON is backed up under `gkc:corrupt:<timestamp>` when storage allows.
- `schemaVersion` is checked. Data from a newer schema is loaded in compatibility mode with a warning; missing/older schemas are migrated through `migrateData`.
- Persistence is debounced by 300 ms. Explicit JSON export is the durable backup mechanism.
- Import validates JSON and replaces app data only after sanitation. A newer schema is rejected.
- Share tokens carry the baseline, current preparation, history, log, decorations, intent, optimizer objective/target and DLC/decoration settings. They never contain saved libraries or personal data.

## Optimizer

- Runs in `src/workers/optimizer.worker.ts`; the UI stays responsive and can cancel.
- Legal-state Dijkstra search with deterministic tie-breaking. State keys include signed/unresolved skulls, part values, tray values, injections, freshness, mistakes, resource counts and Sin Shards.
- Actions: injections, extraction, tray reinsertion and white-direction organ enhancement. Surgical mistakes and Preservative are intentionally excluded from automatic optimization.
- Objectives cover current/unlocked burial, long-term potential, zombie efficiency, target grave/white totals and improvement-per-cost.
- Resource budgets are enforced; relative cost weights are editable but clearly labelled as planning weights, not verified coin prices.
- Search limits (`maxStates`, `timeLimitMs`, `maxActions`) produce a `best-found` label when exhausted.
- If a budget is reached, a deterministic high-quality fallback assembly is evaluated. If its result meets a theoretical upper bound for the modelled actions, it is certified optimal under those assumptions; otherwise it remains `best-found`.
- Plans are replayed through `validateAction` before being applied, so the UI cannot apply an illegal sequence.
- Alternatives are only shown when their action sequence differs meaningfully. When fallback/certification is used, lower-quality search alternatives are suppressed to avoid confusing recommendations.

See `docs/optimization.md` for the algorithm and certification proof shape.

## UI and routing

- Hash routes: `#/calculator`, `#/organs`, `#/graveyard`, `#/zombies`, `#/knowledge`, `#/settings`.
- GitHub Pages serves `index.html` at the project base path; no path-based routes or 404 rewrites are needed.
- Default route is the calculator.
- Share links use `#/calculator?plan=<base64url token>`; the app loads the plan once and replaces the URL with `#/calculator`.
- Responsive layout uses CSS grid with a 1080/860/640 px breakpoint progression. Tables scroll inside their panels rather than widening the page.
- Design tokens define parchment/charcoal/forest/bronze colors, display serif headings and system sans controls. Focus rings, skip link, dialog focus trapping and icon+text labels support keyboard/accessibility use.
- All skull information is communicated with text and counts, not color alone.

## Offline support

`public/sw.js` caches the app shell during install. It uses network-first navigation with cached fallback and cache-first assets with runtime caching. The first online visit is required to populate hashed assets; after that the app can reload offline. Registration is guarded by `import.meta.env.PROD` and failures are non-fatal.

## Testing and CI

- Unit/domain tests: 86 tests across grave scoring, freshness, signed arithmetic, autopsy, embalming, enhancement, zombies, optimization, planner totals and recommendations.
- E2E: 18 Playwright runs (desktop + mobile) covering rendering, editing, injection/undo/redo, optimizer certification and application, persistence, sharing, workshop flow, JSON import/export, direct hash URLs and horizontal overflow.
- CI workflow runs `npm ci`, typecheck, lint, unit tests and build, then deploys the artifact. E2E is local because it uses the system Chrome channel; it can be added to CI with a browser install step if desired.

## Extending the app

1. Add data with source notes. Prefer typed catalogs in `src/data`.
2. Add pure domain functions and boundary tests before UI.
3. Add a Knowledge Base article with confidence/uncertainty.
4. Add saved-state sanitation if the new shape is persisted.
5. Add UI controls only when they are functional; avoid placeholders.
6. Update `docs/game-mechanics.md` and `docs/status.md`.

## Known limitations

- Exact time-dependent decay is not predicted.
- Variable organ generation probabilities and story-corpse exceptions are not modelled.
- Sermon failure chance/rounding is approximate.
- The optimizer is bounded; “best found” is used when no certificate or exhaustion is available.
- No account sync or cloud backup; JSON export is the migration path.
- The app targets the original game, not a sequel.
- Game assets are not bundled or redistributed.
