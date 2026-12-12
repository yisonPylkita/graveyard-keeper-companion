# Graveyard Keeper Companion

An unofficial, frontend-only companion for the original **Graveyard Keeper** and its DLCs. It focuses on the questions that matter at the preparation table: is this corpse worth keeping, which operations are legal now, and what is the cheapest executable sequence to the result you want?

The app is a static React application. All calculations run locally in the browser, all player data stays in `localStorage`, and no backend, account, API key, analytics or paid service is involved.

![Corpse Calculator](docs/screenshots/calculator.png)

## Features

- **Corpse Calculator** with signed internal skull balances, displayed counts, freshness and green-skull handling.
- **Manual simulator** for extraction, reinsertion, surgical mistakes and all eight injections, with per-action legality explanations, undo, redo, editable history and plan saving.
- **Automatic preparation optimizer** with multiple objectives, resource-aware costs, legal-state search, cancellation, workers, multiple alternatives and replayable steps.
- **Organ Workshop** for exact important-organ values, inventory/tray moves, dark organs and Better Save Soul enhancement with per-step Sin Shard costs.
- **Graveyard Planner** for saved graves, decoration condition, wasted decoration, replacement priority, non-grave contributions, total score and hypothetical comparisons.
- **Sermon income estimator** with prayers, church quality and optional money bonuses.
- **Zombie Calculator** for underlying white skulls, resurrection eligibility, production time and candidate comparison.
- **Knowledge Base** with searchable, source-backed mechanics pages, reference tables and engine-generated worked examples.
- **Persistence and backup**: autosave, JSON export/import, shareable URL plans, localStorage schema validation and optional offline caching.

## Live application

- Application: `https://yisonPylkita.github.io/graveyard-keeper-companion/`
- Repository: `https://github.com/yisonPylkita/graveyard-keeper-companion`

## Development

Requirements: Node.js 20.19+ (Node 24 LTS recommended) and npm.

```bash
npm ci
npm run dev
```

The dev server uses the GitHub Pages base path, so open the URL printed by Vite including `/graveyard-keeper-companion/`.

### Checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

End-to-end tests use Playwright with the locally installed Chrome channel:

```bash
npm run test:e2e
```

`test:e2e` builds the production app first, starts `vite preview`, and runs desktop and mobile projects.

### Preview production locally

```bash
npm run build
npm run preview
```

## Deployment

The workflow at `.github/workflows/deploy.yml` runs install, typecheck, lint, unit tests and the production build, then uploads the Vite artifact to GitHub Pages.

Repository setup:

1. Repository **Settings → Pages → Build and deployment → Source** must be **GitHub Actions**.
2. Push to `main`. The workflow deploys `dist/`.
3. The base path is set in `vite.config.ts` to `/graveyard-keeper-companion/`.
4. Navigation uses hash routes (`#/calculator`, `#/organs`, …) so reloads and direct links never require a GitHub Pages 404 fallback.

No secrets are required for the app itself. GitHub Pages uses the repository's standard `GITHUB_TOKEN` with Pages permissions.

## Architecture

- **Stack**: TypeScript strict mode, React, Vite, original CSS design system, Lucide icons, Vitest, Playwright, ESLint and Prettier.
- **Domain first**: pure, independently testable functions in `src/domain`; data catalogs in `src/data`.
- **State**: React context with immutable updates, a versioned localStorage schema and defensive sanitisation.
- **Search**: an on-demand Web Worker runs legal-state Dijkstra search with resource constraints and a deterministic high-quality fallback when a budget is exhausted. Plans are only labelled optimal when the search is exhaustive or when a documented upper-bound certificate is met.
- **Offline**: a small service worker caches the app shell and hashed assets after the first online visit. The calculator does not depend on any runtime network service.

### Screenshots

| Optimizer                                           | Graveyard Planner                                  |
| --------------------------------------------------- | -------------------------------------------------- |
| ![Optimizer result](docs/screenshots/optimizer.png) | ![Graveyard planner](docs/screenshots/planner.png) |

| Organ Workshop                                   | Knowledge Base                                    |
| ------------------------------------------------ | ------------------------------------------------- |
| ![Organ Workshop](docs/screenshots/workshop.png) | ![Knowledge Base](docs/screenshots/knowledge.png) |

More detail:

- [`docs/architecture.md`](docs/architecture.md)
- [`docs/game-mechanics.md`](docs/game-mechanics.md)
- [`docs/optimization.md`](docs/optimization.md)
- [`docs/status.md`](docs/status.md)

## Verification and research

Mechanics were cross-checked against the locally installed GOG build **1.405**, including read-only inspection of `Assembly-CSharp.dll` for the freshness, grave-quality, zombie and resurrection formulas. Community sources were used as corroboration and discovery, not as unquestioned truth.

Known disagreements, uncertain values and unimplemented edge cases are documented in the app and in `docs/game-mechanics.md`. The supplied community spreadsheet was exported read-only; it is an older simplified ordering checklist and is not treated as authoritative.

## Data and privacy

- No analytics, tracking, remote images, advertisements or external runtime calculations.
- Saved corpses, graves, organ inventory, zombie candidates and settings live in this browser.
- JSON export is the backup and transfer mechanism.
- Share links contain only the preparation plan and DLC/decoration settings, not saved libraries.
- Resetting local data requires explicit confirmation and does not touch game save files.

## Adding game data

Most catalogs are plain TypeScript arrays:

- `src/data/parts.ts` — body parts, injection effects, stock defaults and cost weights.
- `src/data/decorations.ts` — headstones and fences, DLC/technology requirements and materials.
- `src/data/graveyard.ts` — non-grave contributions and research sources.
- `src/features/knowledge/articles.tsx` — reference articles.

New mechanics should come with a source, a confidence note in `docs/game-mechanics.md`, and domain tests. Do not silently invent a value to fill a missing field.

## License

Original code and original SVG art are released under the MIT License. Graveyard Keeper and its assets belong to their respective owners. See [`NOTICE.md`](NOTICE.md). This is an unofficial fan-made companion and is not affiliated with Lazy Bear Games or tinyBuild.
