# Implementation status

Updated: 2026-12-12

## Current product

The app is intentionally a single corpse-preparation screen. There are no tabs or graveyard/zombie management pages.

### Complete

- Editable current corpse: red skulls, white skulls, freshness.
- Automatic optimized corpse result.
- Legal, ordered preparation steps with per-step counts.
- Maximum grave rating at 12/16/26 decoration capacity.
- Zombie efficiency for the optimized corpse.
- White skull gain, injection count and red skulls removed.
- Copy-to-clipboard preparation plan with confirmation.
- Illustrated parchment ledger with self-hosted Alegreya and Cinzel typography.
- Inline body-part table showing red/white effects when removed, Allow permissions and In plan markers, plus a variable-organ note.
- Inline master injection switch (off by default), all eight injection checkboxes and a segmented decoration capacity selector.
- Default organ-removal-only plan, safe for players who have not unlocked embalming yet.
- Input/removal-permission/injection/capacity persistence in `localStorage`.
- Responsive single-page design and optional offline caching.
- GitHub Pages deployment through Actions.
- Injection recommendations are gated behind the inline master switch; the default plan never assumes embalming access.
- No organ or body-part restore controls or restoration workflow.

### Deliberately not included now

- Graveyard grave management.
- Zombie candidate lists.
- Organ inventory/workshop.
- Knowledge Base UI.
- Saved corpse library, JSON backups and share links.
- Accounts, cloud sync, analytics.

The underlying domain retains tested mechanics for broader use, but the UI is intentionally focused.

## Verification

- 83 unit/domain tests passing.
- 16 Playwright E2E runs passing across desktop Chrome and mobile emulation.
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e` and `npm run build` pass.
- Live deployment verified on GitHub Pages.
- No browser console errors in verification runs.

## Deployment

- Repository: https://github.com/yisonPylkita/graveyard-keeper-companion
- Live app: https://yisonpylkita.github.io/graveyard-keeper-companion/
- Pages source: GitHub Actions.

## Known limitations

- Assumes a complete, unmodified corpse; hidden signed values are not exposed in the simple input.
- Body-part Allow controls are planning permissions. They do not mutate the corpse counts and there is no restore workflow.
- Plan maximises burial rating at the chosen decoration capacity; it does not offer a separate zombie-optimized plan.
- Temporary organ removal/reinsertion and Better Save Soul enhancement are not exposed in this simplified interface.
- Restore has conflicting community descriptions; +50 freshness points plus decay-multiplier halving is implemented.
- Sermon and other non-corpse systems are not exposed in this UI.
- Exact time-dependent decay is not predicted.
- No cloud sync; data remains in this browser.

## Possible next step

None currently. The product remains one focused corpse-preparation ledger.
