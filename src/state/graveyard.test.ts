import { describe, expect, it } from 'vitest'
import type { SavedGrave } from './types'
import { createDefaultSettings } from './sessions'
import { computeGraveyardSummary, computeSavedGrave, graveyardRecommendations } from './graveyard'

function grave(overrides: Partial<SavedGrave> = {}): SavedGrave {
  return {
    id: 'grave-1',
    name: 'Test grave',
    notes: '',
    status: 'buried',
    corpse: {
      signedRed: 3,
      signedWhite: 6,
      freshness: 100,
      greenSkullsOverride: null,
    },
    decorations: {
      headstoneId: 'gravestone',
      fenceId: 'stone-grave-fence',
      headstoneCondition: 100,
      fenceCondition: 100,
      priestessRing: false,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('graveyard planner calculations', () => {
  it('uses the current effective decoration for corpse replacement recommendations', () => {
    const settings = createDefaultSettings()
    const computation = computeSavedGrave(grave(), settings)
    expect(computation.rating).toBe(1)
    expect(computation.maxRating).toBe(6)
    expect(computation.upgradeGain).toBe(5)
    expect(computation.replacementGain).toBe(3)
    const summary = computeGraveyardSummary([grave()], [], settings)
    const recommendations = graveyardRecommendations(summary)
    expect(recommendations.some((entry) => entry.kind === 'upgrade')).toBe(true)
    expect(recommendations.some((entry) => entry.title.includes('Replace the corpse'))).toBe(false)
  })

  it('counts dug empty and marked plots exactly', () => {
    const settings = createDefaultSettings()
    const summary = computeGraveyardSummary(
      [
        grave({ id: 'dug', status: 'dugEmpty', corpse: null }),
        grave({ id: 'marked', status: 'marked', corpse: null }),
        grave({
          id: 'buried',
          decorations: { ...grave().decorations, headstoneId: 'stone-sculpture-vi' },
        }),
      ],
      [{ id: 'perimeter', name: 'Stone perimeter', rating: 20, createdAt: '' }],
      settings,
    )
    expect(summary.graveTotal).toBe(4)
    expect(summary.nonGraveTotal).toBe(20)
    expect(summary.totalRating).toBe(24)
    expect(summary.negativeCount).toBe(1)
    expect(summary.occupied).toBe(1)
  })

  it('does not double count the old grave in a replacement preview', () => {
    const settings = createDefaultSettings()
    const original = grave({
      decorations: {
        headstoneId: 'stone-sculpture-vi',
        fenceId: '',
        headstoneCondition: 100,
        fenceCondition: 100,
        priestessRing: false,
      },
    })
    const summary = computeGraveyardSummary([original], [], settings)
    const hypothetical = grave({
      id: 'replacement',
      decorations: original.decorations,
      corpse: { signedRed: 0, signedWhite: 26, freshness: 100, greenSkullsOverride: null },
    })
    const next = computeSavedGrave(hypothetical, settings)
    const newTotal = summary.totalRating - summary.computations[0].rating + next.rating
    expect(summary.totalRating).toBe(6)
    expect(next.rating).toBe(12)
    expect(newTotal).toBe(12)
  })
})
