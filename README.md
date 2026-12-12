# Graveyard Keeper Companion

A small, single-purpose companion for preparing corpses in the original **Graveyard Keeper**, presented as the **Keeper’s Ledger**—an illustrated parchment record rather than a modern dashboard.

Enter the corpse’s red skulls, white skulls and freshness. The ledger immediately shows the optimized corpse, maximum grave rating, zombie efficiency, and a short ordered list of injections and removals to perform in game.

There are no tabs, accounts, cloud sync, analytics or backend. It is a static React app and all calculations happen locally.

- **Live app:** https://yisonpylkita.github.io/graveyard-keeper-companion/
- **Repository:** https://github.com/yisonPylkita/graveyard-keeper-companion

![Keeper’s Ledger corpse preparation page](docs/screenshots/calculator.jpg)

## What it does

- Illustrated parchment ledger with self-hosted Alegreya and Cinzel typography.
- Large, clearly editable red/white skull counters with direct entry and step buttons.
- Freshness percentage, slider and decay warning.
- Automatic—not button-triggered—plan calculation.
- Before/after skull comparison, maximum grave rating, zombie efficiency, white gain and injection count.
- Short, legal preparation steps with numbered diamonds, action icons and the resulting red/white counts after every step.
- Inline body-part table:
  - every standard part's icon and red/white effect when removed,
  - an **Allow** control that permits the planner to remove that part,
  - an **In plan** marker on parts the generated sequence actually removes.
- Inline injection controls:
  - a master **Enable injections** switch, off by default,
  - all eight supported fluids shown as illustrated checkboxes,
  - individual toggles once injections are enabled.
- Segmented grave decoration capacity (12 / 16 / 26).
- Compact footer **Copy Plan** action with confirmation.
- Everything stays on one page—no settings dialog, tabs, subpages or saved libraries.
- Inputs and state persist in `localStorage` between visits.
- Optional offline caching after the first visit.

By default, the plan uses **organ removal only**. For the common 4-red / 5-white corpse this gives **2 red / 7 white**, **+7 maximum grave rating**, and **18% zombie efficiency**.

If you enable injections, the same corpse can follow:

```text
Lye → Glue → Silver → Gold → Remove fat → Remove blood
```

ending at **0 red / 12 white**, **+12 maximum grave rating**, and **30% zombie efficiency**. You can then untick any injection you do not have yet.

![Injection plan enabled](docs/screenshots/calculator-injections.jpg)

The layout also compacts vertically so the entire workflow—including the action bar—fits a 1280×900 laptop display:

![Keeper’s Ledger on a laptop](docs/screenshots/calculator-laptop.jpg)

On mobile it stacks into a clear vertical ledger:

![Keeper’s Ledger on mobile](docs/screenshots/calculator-mobile.jpg)

## Assumptions

- The corpse arrives fresh and intact. The entered skull counts always describe that intact corpse; body-part toggles never deduct their effects from the inputs.
- Body-part **Allow** controls are planning permissions, not actions already performed. A checked part stays on the corpse unless the generated plan says to remove it, and the plan only removes a part when that improves the result.
- Unchecking a part means “keep this part”; it does not represent restoring an organ in game.
- Heart, brain and intestines are variable; their combined contribution is already in the entered counts and is not removed individually by this quick planner.
- It optimises for burial quality at the selected decoration capacity. Zombie efficiency is shown for the same optimized corpse.
- Steps are recommendations only; the app never modifies the game.
- Better Save Soul organ enhancement is not exposed in this simplified interface; the underlying engine still contains tested mechanics for it.

## Development

Requires Node.js 20.19+ (Node 24 LTS recommended).

```bash
npm ci
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run build
```

`npm run test:e2e` builds the production app, starts `vite preview`, and runs Playwright against desktop Chrome and mobile emulation.

## Deployment

The GitHub Actions workflow at `.github/workflows/deploy.yml` runs install, typecheck, lint, unit tests, build, and deploys the Vite `dist/` artifact to GitHub Pages. The project is served from:

```text
/graveyard-keeper-companion/
```

Navigation is a single page, so reloads and direct links never need a server rewrite.

## Architecture

- React 19 + TypeScript strict + Vite.
- Pure calculation engine in `src/domain/`; UI in `src/simple/`.
- Legal-state search validates every step and returns only executable sequences.
- Plain CSS design tokens and responsive layout; original SVG skull, body-part, injection, church and ornament art.
- Self-hosted Alegreya and Cinzel fonts (SIL Open Font License).
- Vitest domain tests and Playwright browser tests.
- No remote fonts, images, APIs, analytics or paid services.

More detail:

- [`docs/architecture.md`](docs/architecture.md)
- [`docs/game-mechanics.md`](docs/game-mechanics.md)
- [`docs/optimization.md`](docs/optimization.md)
- [`docs/status.md`](docs/status.md)

## Verification

- **83 unit/domain tests** passing.
- **18 Playwright E2E runs** passing across desktop and mobile.
- Verified against the local game build **1.405** for freshness, grave scoring, zombie efficiency and injection legality.
- The live Pages deployment was checked for successful loading and absence of browser console errors.

## License

Original code and original SVG art are MIT licensed. The self-hosted Alegreya and Cinzel fonts are licensed under the SIL Open Font License 1.1; license texts are in [`docs/licenses`](docs/licenses). Graveyard Keeper and its assets belong to their respective owners. This is an unofficial fan project and is not affiliated with Lazy Bear Games or tinyBuild. See [`NOTICE.md`](NOTICE.md).
