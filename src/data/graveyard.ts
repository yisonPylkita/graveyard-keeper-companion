export interface NonGraveContributionPreset {
  id: string
  name: string
  rating: number
  category: 'perimeter' | 'path' | 'lawn' | 'structure' | 'grave-site' | 'other'
  note: string
}

export const NON_GRAVE_PRESETS: NonGraveContributionPreset[] = [
  {
    id: 'perimeter-wood',
    name: 'Wooden perimeter repaired',
    rating: 10,
    category: 'perimeter',
    note: 'Repairing the graveyard’s wooden perimeter adds 10 rating.',
  },
  {
    id: 'perimeter-stone',
    name: 'Stone perimeter',
    rating: 20,
    category: 'perimeter',
    note: 'Stone perimeter contributes 20 in total, not +20 on top of the wooden 10.',
  },
  {
    id: 'marble-flagstones',
    name: 'Marble flagstones',
    rating: 3,
    category: 'path',
    note: 'Cemetery contribution, not attached to a grave.',
  },
  {
    id: 'lawn-2x3',
    name: 'Lawn (2 × 3)',
    rating: 2,
    category: 'lawn',
    note: 'Footprint must fit without overlap.',
  },
  {
    id: 'lawn-2x4',
    name: 'Lawn (2 × 4)',
    rating: 3,
    category: 'lawn',
    note: 'Footprint must fit without overlap.',
  },
  {
    id: 'lawn-2x6',
    name: 'Lawn (2 × 6)',
    rating: 4,
    category: 'lawn',
    note: 'Footprint must fit without overlap.',
  },
  {
    id: 'lantern',
    name: 'Lantern',
    rating: 4,
    category: 'structure',
    note: 'Requires a prayer-station site.',
  },
  {
    id: 'prayer-station-wood',
    name: 'Wooden prayer station (complete)',
    rating: 2,
    category: 'structure',
    note: 'Contributes −2 while unfinished, +2 when complete.',
  },
  {
    id: 'prayer-station-stone',
    name: 'Stone prayer station (complete)',
    rating: 4,
    category: 'structure',
    note: 'Contributes −2 while unfinished, +4 when complete.',
  },
  {
    id: 'columbarium-stone',
    name: 'Stone columbarium (complete)',
    rating: 12,
    category: 'structure',
    note: 'Contributes −6 while unfinished, +12 when complete.',
  },
  {
    id: 'columbarium-marble',
    name: 'Marble columbarium (complete)',
    rating: 20,
    category: 'structure',
    note: 'Contributes −10 while unfinished, +20 when complete.',
  },
  {
    id: 'dug-grave',
    name: 'Dug but empty grave',
    rating: -2,
    category: 'grave-site',
    note: 'An excavated plot left empty contributes −2.',
  },
  {
    id: 'marked-grave',
    name: 'Marked, unexcavated gravesite',
    rating: 0,
    category: 'grave-site',
    note: 'A planned gravesite contributes 0 until dug.',
  },
]

export interface SourceReference {
  id: string
  title: string
  url: string
  kind: 'implementation' | 'database' | 'wiki' | 'community'
  note: string
  accessed: string
}

export const SOURCES: SourceReference[] = [
  {
    id: 'assembly',
    title: 'Graveyard Keeper v1.405 local game assembly',
    url: 'local://Graveyard Keeper_Data/Managed/Assembly-CSharp.dll',
    kind: 'implementation',
    note: 'Read-only inspection of the locally installed GOG build: Item.GetBodySkulls, WorldGameObject grave quality, Worker.UpdateWorkerLevel, ResurrectionGUI. Highest-confidence evidence for formulas.',
    accessed: '2026-12-12',
  },
  {
    id: 'corpse-spreadsheet',
    title: 'Community corpse calculator spreadsheet',
    url: 'https://docs.google.com/spreadsheets/d/1QVRHyCq6Y7bqWxwz2ZQRdiVMqVbYXFortOqU0oO9ac0/edit?gid=0',
    kind: 'community',
    note: 'Exported read-only and inspected. Its “Bad/Good” model is an older, simplified ordering checklist; it does not model signed negatives, freshness caps or DLC organ enhancement. Used only as historical corroboration.',
    accessed: '2026-12-12',
  },
  {
    id: 'gkdb-embalming',
    title: 'Graveyard Keeper DB — embalming order and white skulls',
    url: 'https://graveyardkeeperdb.wiki/guides/embalming-and-white-skulls',
    kind: 'database',
    note: 'Modern worked examples, injection legality, freshness implementation discussion, organ enhancement and zombie coefficient.',
    accessed: '2026-12-12',
  },
  {
    id: 'gkdb-cemetery',
    title: 'Graveyard Keeper DB — cemetery rating',
    url: 'https://graveyardkeeperdb.wiki/guides/cemetery-rating',
    kind: 'database',
    note: 'Decoration condition example, Priestess’ Ring, non-grave contributions, dug-grave penalty.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-corpse',
    title: 'Graveyard Keeper Wiki — Corpse',
    url: 'https://graveyardkeeper.fandom.com/wiki/Corpse',
    kind: 'wiki',
    note: 'Core corpse behaviour, decay, resurrection threshold and disposal methods.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-embalming',
    title: 'Graveyard Keeper Wiki — Embalming table',
    url: 'https://graveyardkeeper.fandom.com/wiki/Embalming_table',
    kind: 'wiki',
    note: 'Eight injections, one-use rule, red-skull legality and Restore/Preservative descriptions.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-graveyard',
    title: 'Graveyard Keeper Wiki — The Graveyard',
    url: 'https://graveyardkeeper.fandom.com/wiki/The_Graveyard',
    kind: 'wiki',
    note: 'Complete grave decoration ratings, DLC maxima and non-grave graveyard contributions.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-zombie',
    title: 'Graveyard Keeper Wiki — Zombie',
    url: 'https://graveyardkeeper.fandom.com/wiki/Zombie',
    kind: 'wiki',
    note: 'Zombie efficiency table, 16- and 26-skull preparation walkthroughs.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-sin',
    title: 'Graveyard Keeper Wiki — Sin Shard',
    url: 'https://graveyardkeeper.fandom.com/wiki/Sin_Shard',
    kind: 'wiki',
    note: 'Organ enhancement step costs and 36-shard perfect-four-parts total.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-26',
    title: 'Graveyard Keeper Wiki — 26 White Skulls Corpse Guide',
    url: 'https://graveyardkeeper.fandom.com/wiki/26_White_Skulls_Corpse_Guide',
    kind: 'wiki',
    note: 'Perfect 26-white assembly, temporary organ removal and Sin Shard costs.',
    accessed: '2026-12-12',
  },
  {
    id: 'wiki-sermon',
    title: 'Graveyard Keeper Wiki — Sermon',
    url: 'https://graveyardkeeper.fandom.com/wiki/Sermon',
    kind: 'wiki',
    note: 'Base donation rate, prayer quality requirements, prayer money and faith bonuses.',
    accessed: '2026-12-12',
  },
  {
    id: 'steam-26',
    title: 'Steam guide — 26 white skull corpse',
    url: 'https://steamcommunity.com/sharedfiles/filedetails/?id=2275207503',
    kind: 'community',
    note: 'Practical 26-skull sequence and Sin Shard budget.',
    accessed: '2026-12-12',
  },
  {
    id: 'neoseeker',
    title: 'Neoseeker — Autopsies and Embalming',
    url: 'https://www.neoseeker.com/graveyard-keeper/guides/Autopsies_and_Embalming',
    kind: 'community',
    note: 'Early-game organ deltas and preparation strategy.',
    accessed: '2026-12-12',
  },
]
