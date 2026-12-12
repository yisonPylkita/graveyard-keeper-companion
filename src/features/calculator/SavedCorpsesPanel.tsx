import { Copy, FolderOpen, Pencil, Trash2 } from 'lucide-react'
import { useApp } from '../../state/useApp'
import { Badge, EmptyState, SectionHeading } from '../../components/ui'
import { formatSigned } from '../../domain/utils'

export function SavedCorpsesPanel() {
  const { data, loadCorpse, renameCorpse, duplicateCorpse, deleteCorpse } = useApp()

  return (
    <section className="panel">
      <SectionHeading
        kicker="Local library"
        title="Saved preparations"
        hint={`${data.savedCorpses.length} stored in this browser. Loading one replaces the current simulation.`}
      />
      <div className="panel-body">
        {data.savedCorpses.length === 0 ? (
          <EmptyState icon={<FolderOpen />} title="No saved preparations">
            Use “Save corpse” after preparing a body. The starting state, current state and action
            history are kept locally.
          </EmptyState>
        ) : (
          <div className="mini-list">
            {data.savedCorpses.map((corpse) => (
              <div className="mini-list-row" key={corpse.id}>
                <span style={{ minWidth: 0 }}>
                  <strong>{corpse.name}</strong>
                  <span className="tiny faint" style={{ display: 'block' }}>
                    {corpse.summary.displayedRed}R / {corpse.summary.totalWhite}W ·{' '}
                    {corpse.summary.usableWhite} usable · {Math.round(corpse.summary.freshness)}%
                    fresh
                    {corpse.summary.signedRed < 0
                      ? ` · signed red ${formatSigned(corpse.summary.signedRed)}`
                      : ''}
                  </span>
                </span>
                <span className="row" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="button small"
                    onClick={() => loadCorpse(corpse.id)}
                    title="Load this preparation"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="button icon small ghost"
                    aria-label={`Rename ${corpse.name}`}
                    title="Rename"
                    onClick={() => {
                      const name = window.prompt('New corpse name:', corpse.name)
                      if (name?.trim()) renameCorpse(corpse.id, name.trim(), corpse.notes)
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    type="button"
                    className="button icon small ghost"
                    aria-label={`Duplicate ${corpse.name}`}
                    title="Duplicate"
                    onClick={() => duplicateCorpse(corpse.id)}
                  >
                    <Copy />
                  </button>
                  <button
                    type="button"
                    className="button icon small danger"
                    aria-label={`Delete ${corpse.name}`}
                    title="Delete"
                    onClick={() => {
                      if (window.confirm(`Delete “${corpse.name}”?`)) deleteCorpse(corpse.id)
                    }}
                  >
                    <Trash2 />
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="row tiny faint" style={{ marginTop: 10 }}>
          <Badge tone="gold">Backup available in Settings</Badge>
          <span>Saved data never leaves this browser unless you export it.</span>
        </div>
      </div>
    </section>
  )
}
