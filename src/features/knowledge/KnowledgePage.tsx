import { useMemo, useState } from 'react'
import { BookOpen, Info, Search, ShieldCheck } from 'lucide-react'
import { Badge, EmptyState, Notice } from '../../components/ui'
import { KNOWLEDGE_ARTICLES, KNOWLEDGE_CATEGORIES, type KnowledgeArticle } from './articles'

function plainText(article: KnowledgeArticle): string {
  return [article.title, article.summary, article.category, ...article.keywords]
    .join(' ')
    .toLowerCase()
}

export function KnowledgePage() {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState('skulls')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return KNOWLEDGE_ARTICLES
    return KNOWLEDGE_ARTICLES.filter((article) => plainText(article).includes(needle))
  }, [query])

  const displayed = filtered.find((article) => article.id === selectedId) ?? filtered[0] ?? null

  const grouped = KNOWLEDGE_CATEGORIES.map((category) => ({
    category,
    articles: filtered.filter((article) => article.category === category),
  })).filter((group) => group.articles.length > 0)

  const choose = (id: string) => {
    setSelectedId(id)
    setQuery('')
    window.setTimeout(() => {
      document.getElementById('knowledge-article')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 20)
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-block">
          <span className="eyebrow">Mechanics reference</span>
          <h1>Knowledge Base</h1>
          <p className="page-lead">
            Concise, source-backed explanations of corpse scoring, embalming, DLC mechanics and
            endgame targets. Worked examples come from the same engine as the calculators, not
            duplicated arithmetic.
          </p>
          <div className="row tiny" style={{ marginTop: 9 }}>
            <Badge tone="green">
              <ShieldCheck /> Verified against build 1.405
            </Badge>
            <span className="pill">
              <BookOpen size={12} /> {KNOWLEDGE_ARTICLES.length} articles
            </span>
            <span className="pill">Sources linked</span>
          </div>
        </div>
      </header>

      <div className="knowledge-layout">
        <aside className="stack-sm">
          <div className="panel">
            <div className="panel-body tight">
              <div className="input-group">
                <input
                  className="input"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search mechanics…"
                  aria-label="Search knowledge base"
                />
                <Search size={16} style={{ alignSelf: 'center', color: 'var(--faint)' }} />
              </div>
              <p className="tiny faint" style={{ margin: '6px 0 0' }}>
                {filtered.length} of {KNOWLEDGE_ARTICLES.length} articles
              </p>
            </div>
          </div>
          <div className="knowledge-nav">
            {grouped.map((group) => (
              <div key={group.category}>
                <div className="knowledge-nav-category">{group.category}</div>
                {group.articles.map((article) => (
                  <button
                    type="button"
                    key={article.id}
                    className="knowledge-nav-button"
                    aria-current={article.id === displayed?.id}
                    onClick={() => choose(article.id)}
                  >
                    {article.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="notice info">
            <Info />
            <div>
              Community guides sometimes describe older builds. Statements in this base are marked
              by confidence in the “Known uncertainties” article.
            </div>
          </div>
        </aside>

        <div id="knowledge-article" className="stack">
          {displayed ? (
            <article className="panel article">
              <div className="panel-header">
                <div>
                  <span className="panel-kicker">{displayed.category}</span>
                  <h2 className="panel-title" style={{ fontSize: '1.35rem' }}>
                    {displayed.title}
                  </h2>
                  <p className="panel-hint">{displayed.summary}</p>
                </div>
                <BookOpen size={20} color="var(--gold)" aria-hidden="true" />
              </div>
              <div className="panel-body">
                <div className="article-body">{displayed.render()}</div>
              </div>
            </article>
          ) : (
            <section className="panel">
              <div className="panel-body">
                <EmptyState icon={<BookOpen />} title="No matching articles">
                  Try a broader search such as “gold”, “freshness”, “26” or “zombie”.
                </EmptyState>
              </div>
            </section>
          )}

          {filtered.length > 1 && query.trim() ? (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <span className="panel-kicker">Search results</span>
                  <h2 className="panel-title">{filtered.length} matching articles</h2>
                </div>
              </div>
              <div className="panel-body">
                <div className="preset-grid">
                  {filtered.map((article) => (
                    <button
                      type="button"
                      key={article.id}
                      className="preset-card"
                      onClick={() => choose(article.id)}
                    >
                      <strong>{article.title}</strong>
                      <span>{article.summary}</span>
                      <span className="badge">{article.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          <Notice tone="info">
            This reference is maintained from the game build, the detailed Graveyard Keeper DB, the
            community wiki and player testing. It never presents uncertain mechanics as verified.
            See “Known uncertainties” and “Research sources”.
          </Notice>
        </div>
      </div>
    </div>
  )
}
