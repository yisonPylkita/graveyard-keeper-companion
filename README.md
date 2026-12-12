# Graveyard Keeper Companion

A small, single-purpose companion for preparing corpses in the original **Graveyard Keeper**.

Enter the corpse’s red skulls, white skulls and freshness. The app immediately shows the optimized corpse, the maximum grave rating, its zombie efficiency, and a short ordered list of injections and removals to perform in game.

There are no tabs, accounts, cloud sync, analytics or backend. It is a static React app and all calculations happen locally.

- **Live app:** https://yisonpylkita.github.io/graveyard-keeper-companion/
- **Repository:** https://github.com/yisonPylkita/graveyard-keeper-companion

![Corpse preparation page](docs/screenshots/calculator.png)

## What it does

- Large, editable red/white skull inputs and a freshness slider.
- Automatic—not button-triggered—plan calculation.
- Short, legal preparation steps with the resulting red/white counts after every step.
- Maximum grave rating using your selected decoration tier.
- Zombie efficiency for the optimized corpse.
- Summary of white skulls gained, injections used and Sin Shards spent.
- Copy the full plan to the clipboard.
- Small settings dialog for:
  - available decoration tier (base 12 / Game of Crone 16 / Better Save Soul 26),
  - an **Enable injections** switch, off by default,
  - individual injection checkboxes that appear only after injections are enabled,
  - optional Better Save Soul organ enhancement and Sin Shard stock.
- Inputs and settings persist in `localStorage` between visits.
- Optional offline caching after the first visit.

By default, the plan uses **organ removal only**. For the common 4-red / 5-white corpse this gives **2 red / 7 white**, **+7 maximum grave rating**, and **18% zombie efficiency**.

If you enable injections, the same corpse can follow:

```text
Lye → Glue → Silver → Gold → Remove fat → Remove blood
```

ending at **0 red / 12 white**, **+12 maximum grave rating**, and **30% zombie efficiency**. You can then untick any injection you do not have yet.

![Injection plan enabled](docs/screenshots/calculator-injections.png)

## Assumptions

- The planner assumes a complete, unmodified corpse with the visible skull counts you enter.
- It optimises for burial quality at the selected decoration capacity. Zombie efficiency is shown for the same optimized corpse.
- Steps are recommendations only; the app never modifies the game.
- Hidden signed skull edge cases are preserved internally, but the simple input accepts the visible counts from the game.
- For exact important-organ values or endgame organ assembly, the calculation engine supports more, but the current interface intentionally stays focused on simple corpse processing.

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
- Plain CSS design system; original SVG skull art; Lucide icons.
- Vitest domain tests and Playwright browser tests.
- No remote fonts, images, APIs, analytics or paid services.

More detail:

- [`docs/architecture.md`](docs/architecture.md)
- [`docs/game-mechanics.md`](docs/game-mechanics.md)
- [`docs/optimization.md`](docs/optimization.md)
- [`docs/status.md`](docs/status.md)

## Verification

- **83 unit/domain tests** passing.
- **14 Playwright E2E runs** passing across desktop and mobile.
- Verified against the local game build **1.405** for freshness, grave scoring, zombie efficiency and injection legality.
- The live Pages deployment was checked for successful loading and absence of browser console errors.

## License

Original code and original SVG art are MIT licensed. Graveyard Keeper and its assets belong to their respective owners. This is an unofficial fan project and is not affiliated with Lazy Bear Games or tinyBuild. See [`NOTICE.md`](NOTICE.md).
