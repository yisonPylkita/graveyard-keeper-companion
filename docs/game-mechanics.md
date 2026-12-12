# Game mechanics

This document records the rules implemented by the calculation engine, the evidence behind them, and where uncertainty remains. The current UI is intentionally limited to simple corpse preparation; some engine capabilities documented here are not exposed as separate screens. Accuracy takes priority over filling every field.

## Evidence hierarchy

1. **Verified from game implementation** — read-only inspection of the locally installed GOG build **1.405**, `Graveyard Keeper_Data/Managed/Assembly-CSharp.dll`. Relevant methods include `Item.GetBodySkulls`, `Item.GetItemQuality`, `WorldGameObject` grave quality, `BodyCraftGUI.CheckEmbalmAvailability`, `Worker.UpdateWorkerLevel`, `ResurrectionGUI.CanCraftZombie` and `OrganEnhancerGUI.MAX_ORGAN_ENHANCING_CUP`.
2. **Corroborated by a detailed current database and the wiki** — Graveyard Keeper DB and the community wiki.
3. **Community guides and player reports** — useful discovery sources, but sometimes describe older versions or omit signed values.
4. **Uncertain/conflicting** — explicitly called out below. The app never presents these as verified.

The supplied community spreadsheet was exported read-only and inspected. It is an older three-tab checklist based on visible “Bad/Good” counts and greedy ordering. It does not model signed negatives, proportional freshness, 90% rounding, Better Save Soul enhancement or DLC decoration caps. It can suggest a reasonable early order but is not authoritative.

## Skull model

Every corpse is the sum of:

- present body parts,
- applied injections,
- surgical mistakes,
- the unresolved contribution of variable important organs (in quick mode).

Two balances are tracked:

```text
signedRed = sum(part red) + unresolved red + injection red + mistakes
signedWhite = sum(part white) + unresolved white + injection white - mistakes

displayedRed = max(0, signedRed)
totalWhite = max(0, signedWhite)
```

The game HUD clamps only for display. The calculator never clamps an intermediate signed total and then continues applying deltas. This preserves hidden negative values.

State can also contain an optional manual green-skull count. It overrides burial decay but never changes the underlying white total or resurrection eligibility.

**Evidence:** `Item.GetBodySkulls` sums item and inventory skull values, then clamps negative/positive display counts; signed item values can be negative. Tested in `src/domain/corpse.test.ts` and `src/domain/embalming.test.ts`.

## Freshness and decay

The verified burial calculation is:

```text
roundedFreshness = ceil(rawFreshnessPercent)
effectiveFreshness = roundedFreshness > 90 ? 100 : roundedFreshness
usableWhite = floor(totalWhite * effectiveFreshness / 100)
lostWhite = totalWhite - usableWhite
greenSkulls = lostWhite
```

Consequences:

- 2 white at 100%, 95% or 91% → 2 usable.
- 2 white at exactly 90% → 1 usable.
- 2 white at 89.9% → 90% effective → 1 usable.
- 10 white at 80% → 8 usable.
- Any raw freshness whose ceiling is above 90 is treated as fully fresh.

Resurrection uses raw freshness, not the burial-adjusted effective percentage:

```text
resurrectionEligible = rawFreshness >= 90
```

**Evidence:** `Item.GetBodySkulls` performs `CeilToInt(durability * 100)`, sets values above 90 to 100, then floors `positive * effective / 100`. `ResurrectionGUI.CanCraftZombie` requires `_body.durability >= 0.9`. Boundary and fractional cases are tested in `src/domain/corpse.test.ts`.

### Restore and Preservative

- **Preservative** stops future decay: multiplier 0, current freshness unchanged.
- **Restore** adds 50 freshness points, capped at 100, and halves the remaining decay multiplier.
- The app does not predict time-to-decay because location, pallet, table, morgue and other modifiers are not fully verified.

There is a source disagreement about Restore. Older flavour text says “reduces body decay by 50%”, which could mean halving the decay gap. The detailed database and a player test describe +50 freshness points. The implementation follows +50 points plus decay-multiplier halving. The discrepancy is recorded here and in the app’s settings assumptions.

## Grave scoring

The verified formula for a buried corpse is:

```text
headstoneQuality = roundToTenth(headstoneRating * headstoneCondition / 100)
fenceQuality     = roundToTenth(fenceRating * fenceCondition / 100)
rawDecoration    = headstoneQuality + fenceQuality + ringBonus
effectiveDecoration = floor(rawDecoration)

graveRating = min(usableWhite, effectiveDecoration - displayedRed)
```

Rules:

- Each piece is rounded to one decimal separately before summing.
- The combined decoration is floored before subtracting red.
- A grave can be negative.
- Decoration compensates for red first.
- Decoration beyond `displayedRed + usableWhite` is wasted.
- A grave cannot exceed usable white.
- Empty/undug plots contribute 0; a dug empty grave contributes −2.
- The optional Priestess’ Ring adds +1 decoration point. It is not part of the standard 4/16/26 DLC maxima.

Derived values:

```text
decorationNeededForFullPotential = displayedRed + usableWhite
unusedDecoration = max(0, effectiveDecoration - displayedRed - usableWhite)
maximumUnlockedGrave = min(usableWhite, maxUnlockedDecoration - displayedRed)
```

**Evidence:** `WorldGameObject` grave quality computes `min(floor(inventoryQuality) - negative, positiveAvailable)`. `Item.GetItemQuality` for grave items uses `Mathf.Round(definition.quality * 10 * durability) / 10`. `Item.GetBodySkulls` supplies the displayed red and usable white. Tested in `src/domain/graveyard.test.ts`.

## Decoration caps

| Content          | Max headstone | Max fence | Combined |
| ---------------- | ------------: | --------: | -------: |
| Base game        |             7 |         5 |       12 |
| Game of Crone    |             9 |         7 |       16 |
| Better Save Soul |            15 |        11 |       26 |

These are represented by the local decoration catalog in `src/data/decorations.ts`. “Maximum unlocked” in the app is computed from the individual decoration checkboxes in Settings, filtered by enabled DLC. It is not simply the maximum DLC tier.

## Autopsy

Values are contributions while the part is inside the body. Removing subtracts the contribution.

| Part               |      Red |    White | Enhanceable |
| ------------------ | -------: | -------: | ----------- |
| Skull              |       −1 |        0 | No          |
| Bone               |        0 |        0 | No          |
| Flesh              |        0 |       +1 | Yes         |
| Skin               |       −1 |       +1 | Yes         |
| Blood              |       +1 |       −1 | Yes         |
| Fat                |       +1 |       −1 | Yes         |
| Heart              | variable | variable | Yes         |
| Brain              | variable | variable | Yes         |
| Intestines         | variable | variable | Yes         |
| Surgical mistake   |       +1 |       −1 | No          |
| Typical dark organ |       +4 |       +1 | No          |

Important organs are generated from a restricted set. Examples include −2/+3, 0/+3, +2/+3 and +2/0. They are not exhaustive, and the app does not generate probabilities or claim every numerical pair is valid. Enter inspected values only.

Extracted organs remain in the preparation tray and can be reinserted. Enhancement operates on the tray organ; insertion uses its current values. A standard organ cannot occupy two body slots, and an organ identity cannot be in two places inside the engine.

**Evidence:** Prompt handover, wiki part pages, Graveyard Keeper DB, and the game's body-part data. Tests: `src/domain/corpse.test.ts`, `src/domain/enhancement.test.ts`.

## Embalming

| Injection    | Red | White | Freshness effect                  |
| ------------ | --: | ----: | --------------------------------- |
| Lye          |  +1 |    +1 | none                              |
| Glue         |   0 |    +1 | none                              |
| Silver       |  −1 |    +1 | none                              |
| Gold         |  −2 |    +2 | none                              |
| Dark         |  +2 |     0 | none                              |
| Acid         |  −1 |    −1 | none                              |
| Restore      |   0 |     0 | +50 points, decay multiplier ×0.5 |
| Preservative |   0 |     0 | decay multiplier 0                |

Legality is checked against the state immediately before the action:

- the injection type has not already been used,
- simulated stock is available,
- a negative red effect cannot remove more red than is currently displayed,
- a negative white effect cannot remove more white than is currently displayed,
- freshness is not part of the skull-removal check.

`BodyCraftGUI.CheckEmbalmAvailability` checks red and white independently. That means Acid requires at least one displayed skull of each colour. Silver and Gold follow the same generic rule. Autopsy can push signed balances below zero; it does not enforce the injection rule.

### Ordering matters

Start 1 red / 2 white:

1. Gold is illegal (needs 2 displayed red).
2. Lye → 2 red / 3 white.
3. Gold → 0 red / 5 white.
4. Remove fat → 0 red / 6 white.

A final arithmetic result does not prove a plan is executable. The optimizer searches states and checks each action at the moment it is applied.

### Standard 12-white sequence

Start 4 red / 5 white:

| Step         | Red | White |
| ------------ | --: | ----: |
| Initial      |   4 |     5 |
| Lye          |   5 |     6 |
| Glue         |   5 |     7 |
| Silver       |   4 |     8 |
| Gold         |   2 |    10 |
| Remove blood |   1 |    11 |
| Remove fat   |   0 |    12 |

This is a mandatory regression test in `src/domain/embalming.test.ts` and the worked example used by the engine.

## Better Save Soul enhancement

Eligible families: blood, fat, flesh, skin, heart, brain, intestines. Skull, bone, dark organs and surgical mistakes are ineligible. The cap is +3 for each colour.

```text
stepCost = max(0, currentSelectedColourValue) + 2
```

Examples:

- Blood white −1 → +3: 2 + 2 + 3 + 4 = **11** Sin Shards.
- Flesh/skin +1 → +3: 3 + 4 = **7** Sin Shards.
- Four standard parts to +3: 11 + 11 + 7 + 7 = **36** Sin Shards.
- The seven original parts plus organs provide the 21 pre-embalming white for a 26-white corpse.

Red enhancement is supported by the same per-step cost model. It is rarely optimal for burial because negative red is valuable, but it can be used to enable injections. The white-cost formula is verified by the wiki and the detailed database; symmetry for red is corroborated by the Organ Enhancer UI but less independently tested.

The app enforces the game flow: extract/select an organ on the tray, enhance, then insert. It never enhances an organ that is currently inside the corpse.

## Perfect 26-white corpse

A legal example:

- skull −1/0, bone 0/0;
- flesh, skin, blood, fat, heart, brain and intestines all at +3 white;
- variable organ red total +2;
- starting assembly 2 red / 21 white;
- Lye → 3/22, Glue → 3/23, Silver → 2/24, Gold → 0/26.

The preset is hypothetical but uses legal values. The optimizer must still find an executable injection order for the actual assembly and stock. It does not hardcode one universal recipe.

## Zombies

```text
effectiveWhite = max(1, totalWhite)
efficiencyFraction = effectiveWhite / 40
efficiencyPercent = effectiveWhite * 2.5
gameDisplayedPercent = roundHalfEven(efficiencyPercent)
```

Verified examples: 4 → 10%, 8 → 20%, 12 → 30%, 16 → 40%, 20 → 50%, 26 → 65%. A 1-white zombie is 2.5% internally and 2% in the game’s half-even display. Red skulls do not reduce efficiency. Freshness must be at least 90% to resurrect, but does not scale efficiency afterward.

**Evidence:** `Worker.UpdateWorkerLevel`; wiki table; `ResurrectionGUI`. Tests: `src/domain/zombies.test.ts`.

## Sermon estimate

Successful sermons use a base of **3 copper per graveyard rating**. Prayer quality and perks can multiply money and faith. The app’s estimate:

```text
base = max(0, graveyardRating * 3)
estimated = floor(base * (1 + prayerMoneyBonus + userMoneyBonus))
faith ≈ max(0, churchRating / 5) * (1 + prayerFaithBonus + userFaithBonus)
```

This is explicitly an estimate. Exact prayer success chance, some rounding and perk interactions are not fully verified. A fuller planner could show prayer requirements and church-quality success comparisons; the current corpse UI does not.

## Non-grave graveyard contributions

Catalogued verified examples:

- Wooden perimeter repaired: +10.
- Stone perimeter: +20 total (not +20 on top of the wooden 10).
- Marble flagstones: +3.
- Lawn footprints 2×3, 2×4, 2×6: +2, +3, +4.
- Lantern: +4.
- Wooden prayer station: −2 unfinished, +2 complete.
- Stone prayer station: −2 unfinished, +4 complete.
- Stone columbarium: −6 unfinished, +12 complete.
- Marble columbarium: −10 unfinished, +20 complete.
- Marked unexcavated grave: 0.
- Dug empty grave: −2.

The total is the sum of grave contributions plus non-grave contributions. Replacement comparisons subtract the old grave once before adding the hypothetical replacement.

## DLC capabilities

- **Breaking Dead** — zombies and resurrection. Usually included in current editions; the setting exists for old/limited installs.
- **Stranger Sins** — tavern/story content, no core skull formula change.
- **Game of Crone** — advanced stones and fences, 16-point decoration tier.
- **Better Save Soul** — Sin Shards, Organ Workbench, enhancement and 26-point tier.

The app models DLC as individual capabilities, not one difficulty switch.

## Research notes

### Spreadsheet

The supplied Google Sheet was exported as XLSX and parsed read-only. It contains three tabs (`Calculator`, `Use This`, `Fix`) using “Bad/Good” counters, a minimum corpse level, greedy injection order, and formula-driven procedure text. It does not use signed values, freshness decay, fractional condition quality or DLC enhancement. It was treated as historical corroboration for early-game ordering only.

### Confirmed implementation details

- Displayed red/white clamp, signed values remain.
- Freshness ceiling/above-90/floor behavior.
- Grave formula and per-piece condition rounding.
- Zombie white/40 coefficient and 90% resurrection threshold.
- One decimal quality rounding for grave items.

### Community disagreements and uncertainties

- **Restore** wording versus +50 points.
- **Acid legality** is inferred from the generic negative-effect check; the game data confirms the effect, and the UI enforces one displayed red and one white.
- **Red enhancement cost** is assumed symmetric with white; the enhancement UI increments either colour and caps at 3.
- **Valid variable-organ combinations** are not fully enumerated. The app does not generate random organs.
- **Sermon success/failure chance**, exact rounding and perk interactions are approximate.
- **Decay-rate modifiers** are not predicted; only freshness actions are modelled.
- **Priestess’ Ring** is modelled as +1 without condition; its full quest/edition availability is not exhaustively verified.
- **Special story corpses** with unusual anatomy are not modelled.

## Test map

| Area                                                    | File                                                        |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| Grave scores, freshness, signed totals, autopsy         | `src/domain/graveyard.test.ts`, `src/domain/corpse.test.ts` |
| Embalming legality and 12-skull regression              | `src/domain/embalming.test.ts`                              |
| Enhancement costs, 26-skull assembly                    | `src/domain/enhancement.test.ts`                            |
| Zombie efficiency                                       | `src/domain/zombies.test.ts`                                |
| Optimizer legality, determinism, budgets, certification | `src/domain/optimization.test.ts`                           |
| Browser flows, settings and persistence                 | `e2e/app.spec.ts`                                           |

## Sources

The original research was collected from the following sources. The current simplified app does not include a separate source browser. Primary sources include:

- Local `Assembly-CSharp.dll`, GOG build 1.405.
- Graveyard Keeper DB: embalming/white skulls and cemetery rating guides.
- Graveyard Keeper Wiki: Corpse, Embalming table, The Graveyard, Zombie, Sin Shard, Sermon, 26 White Skulls Corpse Guide.
- Supplied community spreadsheet.
- Steam, Neoseeker and Reddit community guides as discovery/corroboration sources.

Game names and assets remain the property of Lazy Bear Games and tinyBuild. This is an unofficial fan project.
