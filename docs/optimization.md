# Optimization engine

## What is searched

The optimizer searches legal preparation states, not subsets of effects. A plan is executable by construction because every transition calls the same `validateAction` used by the manual simulator.

Actions:

- apply an injection not already used and available in stock,
- extract any present organ (except when disabled by constraints),
- insert a tray organ into an empty family slot (except when disabled),
- enhance a tray organ's white value by one step (Better Save Soul),
- never record a surgical mistake or apply Preservative automatically.

Surgical mistakes cannot improve any supported objective, and Preservative has no immediate skull/freshness effect. Excluding them keeps the search meaningful. Restore is only generated if it actually increases usable white.

## State key

```text
parts (family + red + white + dark)
tray (values, sorted)
unresolved red/white
applied injections
injection stock + Sin Shards
freshness + decay multiplier + preservation
mistakes + green override
```

Equivalent organ identities with the same family and values collapse, which prevents duplicate-value state explosion. The key contains everything that can affect future legality or the score.

## Search

- **Algorithm:** Dijkstra / uniform-cost search with non-negative relative cost weights.
- **Queue:** binary min-heap ordered by cost, then action count, then canonical state key for deterministic results.
- **Visited proof:** a state key is only expanded at its cheapest known cost. Expensive routes to an equivalent state are discarded.
- **Cycles:** reversible extraction/reinsertion is naturally deduplicated by the state key. No path can loop forever.
- **Bounds:** maximum actions, maximum explored states, wall-clock limit. The worker remains cancellable.
- **Objectives:** current grave, unlocked-decoration grave, white potential, zombie efficiency, target grave, target white, improvement per relative cost.
- **Tie-breaking:** higher objective metric, then lower cost, then fewer actions, then canonical key. Equivalent inputs produce stable plans.
- **Target objectives:** lowest-cost state that reaches the target; if unreachable, the closest higher-metric state with the lowest cost.

The search is exhaustive within the configured depth/budget before claiming proof, unless a theoretical upper bound is met.

## Cost model

Default relative weights:

| Action           |          Weight |
| ---------------- | --------------: |
| Lye              |               2 |
| Glue             |               2 |
| Silver           |               3 |
| Gold             |               5 |
| Dark             |               2 |
| Acid             |               2 |
| Restore          |               3 |
| Preservative     |               3 |
| Extraction       |               1 |
| Insertion        |               1 |
| Enhancement      | 1 per Sin Shard |
| Surgical mistake |               1 |

The engine accepts editable weights. The current simplified UI uses the defaults and does not present them as coin prices or verified ingredient costs. Real limited stock is modelled separately in simulation resources.

## Injection availability in the simple UI

The simplified page disables injections by default. It supplies injection stock only when the user enables the inline master switch and leaves the individual type checked. For body parts, it passes only the parts marked **Allow** as present in the planning corpse. Unchecked parts are absent from the search but remain baked into the unresolved skull balance, so their contribution is never deducted twice and the visible corpse counts stay intact. This keeps the default plan limited to organ removal for early-game players. The engine itself remains unaware of UI defaults; it simply receives zero or non-zero stock and the current body representation. Organ enhancement is not exposed in the simplified UI.

## Quick mode and important organs

Quick mode receives aggregate signed red/white counts. The six standard parts are known, and the heart/brain/intestines contribution is retained as an unresolved balance that cannot be selectively enhanced or extracted. This avoids inventing organ values.

Consequences:

- The engine can reach the 12-white standard plan without enhancement and up to 22 white with four enhanced standard parts in its broader API, although the current simplified UI does not expose enhancement.
- The perfect 26-white target requires exact important organs, which the current simple UI does not accept.
- The engine can model exact organ states; the simplified interface intentionally stays with visible aggregate counts.

## Deterministic fallback and certification

When the search budget is reached, the engine evaluates a small set of deterministic assembly strategies:

1. Extract, enhance to +3 white and reinsert flesh, skin, blood and fat.
2. Enhance flesh and skin, leave blood and fat removed.
3. Extract blood and fat without enhancing.

Each assembly then runs a short injection-only search. The best resulting plan is compared with the search result. This gives the user a strong, legal fallback instead of an arbitrary partial plan.

### Upper-bound certificate

For maximizing objectives, the engine computes a theoretical upper bound on white skulls from the **current available organs**:

```text
bestPartWhite(family) = max over present/tray organs:
    enhanceable && BSS ? max(currentWhite, 3) : currentWhite

upperWhite =
    currentTotalWhite
    - currentPartsWhite
    + sum(bestPartWhite)
    + futureBeneficialInjectionWhite
```

Only unused, in-stock beneficial injections are counted. This deliberately ignores injection ordering and shard budgets, so it is a valid (possibly loose) upper bound.

Certification:

- **Maximum unlocked burial:** final `maxGraveRating >= min(upperWhite, unlockedDecorationMax)`.
- **Current-decoration burial:** final `graveRating >= min(upperWhite, currentEffectiveDecoration)`.
- **Zombie efficiency:** final `totalWhite >= upperWhite`.
- **Potential:** final `totalWhite >= upperWhite` and displayed red 0.

If a fallback plan reaches the bound, it is mathematically optimal within the modelled actions and resources, even if the exhaustive search was cut short. The simplified UI labels this `Optimal plan`; the underlying result carries a certified flag and explanatory notes.

If the bound is not met, the result remains `Best found` or `Target unreachable` with an explicit note.

## Apply semantics

`applyOptimizationPlan` replays every action through validation. If the corpse state changed after the search, a stale plan fails safely with an error instead of mutating the simulation incorrectly. Applying a plan only changes the app's simulated state; it never touches the game.

## Alternatives

Alternatives are generated only when they differ from the main action sequence:

- a no-Gold variant if Gold was used,
- a fewest-actions variant with equal or better quality,
- a higher-quality variant for target objectives.

When a fallback/certified plan is used, lower-quality main-search alternatives are suppressed because they would suggest downgrading a certified result. The current simple UI requests no alternatives.

## Known limitations

- Search is limited by state/time/action budgets, especially with full advanced assemblies.
- Variable organ generation probabilities are not modelled.
- Randomized surgery failures are not modelled as guaranteed outcomes.
- The upper bound only certifies maximizing objectives, not minimum-cost targets.
- Relative cost weights are subjective unless the user sets them to their own resource values.
