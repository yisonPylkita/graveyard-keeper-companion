# Implementation status

Updated: 2026-12-12

## Complete

### Foundation

- Vite + React 19 + TypeScript 6 strict + Vitest + Playwright + ESLint + Prettier.
- GitHub Pages base path `/graveyard-keeper-companion/`.
- Hash routing with direct URL/reload support.
- Original dark medieval visual system, responsive layouts, accessible skull icons and text labels.
- Versioned localStorage schema with sanitation, corrupt-data backup, JSON import/export and DLC-aware share tokens.
- Optional offline shell/asset caching through a small service worker.

### Corpse Calculator

- Signed internal red/white balances, displayed counts, hidden negatives and unresolved important-organ aggregate.
- Proportional freshness with ceiling/above-90/floor rule, green/lost display, manual green override and resurrection eligibility.
- Current and unlocked grave ratings, decoration condition, waste, needed decoration, Priestess’ Ring option.
- Manual autopsy and injection simulator with exact disabled reasons, effect previews, stock consumption, undo/redo, editable history and reset.
- All eight injections, one-use rules, state-dependent Silver/Gold/Acid legality and surgical mistakes.
- Presets for early game, 12-skull, high-red, decomposed, hidden-negative, zombie and perfect 26.
- Save/load/rename/duplicate/delete of corpse preparations.
- URL sharing of plan, operation history, decorations and DLC settings.

### Optimization

- Worker-backed legal-state search over injections, extraction, reinsertion and white organ enhancement.
- Seven objectives, constraints, relative cost weights, stock/shard limits, deterministic tie-breaking.
- Proven/best-found labelling, progress, cancellation and search limits.
- Theoretical upper-bound certificate for maximizing objectives when a fallback reaches it.
- Planner replay, multiple alternatives and explicit assumptions.
- Quick-mode limits documented; advanced 26-white path tested.

### Organ Workshop

- Exact 9-family assembly, contribution inspection, extraction/reinsertion.
- Storage inventory with add/delete/filter/sort/search.
- Tray and storage moves, family occupancy checks, unique organ identity handling.
- Better Save Soul white/red enhancement with per-step and to-cap costs.
- Dark/skull/bone rejection, shard consumption, undo/redo.
- Load calculator corpse / copy exact assembly back; 26-skull preset; heuristic “find best corpse”.
- Warning for unresolved quick-mode aggregates and Cultist visibility.

### Graveyard Planner

- Saved graves (buried, marked, dug empty), decoration condition, notes.
- Add current corpse, add/edit/duplicate/delete graves.
- Summary: occupied, total, average, best/worst, negatives, perfect, waste, improvement/repair potential.
- Sorting and recommendations using current effective decoration, repair, upgrade and replacement priority.
- Non-grave contribution presets and custom entries.
- Hypothetical replacement comparison without modifying the saved grave.
- Sermon estimate with prayers, quality, church rating, money/faith bonuses, success requirement warning.

### Zombies

- Current calculator metrics, manual candidates, saved candidate comparison.
- Underlying white efficiency, game rounding, red irrelevance and separate resurrection eligibility.
- Production-time table and general multiplier.
- Persistence and delete.
- Breaking Dead disabled warning.

### Knowledge Base

- 23 searchable articles covering all required topics.
- Engine-generated worked examples for grave scoring, freshness, 12/16/26-white, enhancement costs, zombies and sermons.
- Full decoration catalog, autopsy and injection tables.
- Known uncertainties and linked sources.
- DLC/version differences and strategy guidance.

### Testing

- 86 unit/domain tests passing.
- 18 Playwright E2E runs passing across desktop Chrome and mobile emulation.
- E2E covers rendering, counts, injection/undo/redo, optimizer certification/application, save/reload persistence, sharing, workshop enhancement, JSON export/import, direct hash URL and mobile overflow.
- Service worker offline reload manually verified.

## Deployment

- GitHub repository: `https://github.com/yisonPylkita/graveyard-keeper-companion`
- Live application: `https://yisonPylkita.github.io/graveyard-keeper-companion/`
- GitHub Actions workflow is in `.github/workflows/deploy.yml`.
- If a subsequent session finds deployment incomplete, check repository Pages settings: **Source = GitHub Actions**, then re-run the workflow.

## Remaining limitations

- Exact time-to-decay is not predicted because environment/workstation modifiers are not fully verified.
- Variable important-organ generation probabilities are not modelled; only user-entered exact values are supported.
- Sermon failure chance and some rounding/perk interactions are approximate.
- Restore has conflicting source descriptions; +50 freshness points + decay halving is implemented.
- Red-direction organ enhancement cost is assumed symmetric with white enhancement.
- Optimizer advanced inventory assembly is heuristic, not global.
- No cloud sync; JSON export is the backup path.
- No account/authentication by design.
- TypeScript 6 is used because typescript-eslint currently requires `<6.1`; upgrade when tooling supports TS 7.

## Next useful work

1. Add a tile-based graveyard layout designer after the planner is accepted.
2. Verify Restore, red enhancement and sermon rounding in-game with controlled saves.
3. Add more variable-organ presets from observed game data, with probabilities only if documented.
4. Add an inventory-aware branch-and-bound optimizer for exact advanced assembly.
5. Optionally add E2E to CI with a Playwright browser install step.
6. Add a PWA manifest and install prompt if desired.
