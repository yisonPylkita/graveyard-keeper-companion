import { useEffect, useRef, useState } from 'react'
import { BookOpen, Brain, Calculator, Landmark, Settings, Skull } from 'lucide-react'
import { AppProvider } from './state/AppProvider'
import { useApp } from './state/useApp'
import { useHashRoute, type TabId } from './hooks/useHashRoute'
import { BrandSkull } from './components/SkullIcon'
import { Notice } from './components/ui'
import { decodeShareToken } from './storage/storage'
import { CalculatorPage } from './features/calculator/CalculatorPage'
import { OrganWorkshopPage } from './features/organs/OrganWorkshopPage'
import { GraveyardPlannerPage } from './features/graveyard/GraveyardPlannerPage'
import { ZombiesPage } from './features/zombies/ZombiesPage'
import { KnowledgePage } from './features/knowledge/KnowledgePage'
import { SettingsPage } from './features/settings/SettingsPage'

const TABS: Array<{ id: TabId; label: string; icon: typeof Calculator }> = [
  { id: 'calculator', label: 'Corpse Calculator', icon: Calculator },
  { id: 'organs', label: 'Organ Workshop', icon: Brain },
  { id: 'graveyard', label: 'Graveyard Planner', icon: Landmark },
  { id: 'zombies', label: 'Zombies', icon: Skull },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function AppFrame() {
  const {
    data,
    storageWarning,
    saveStatus,
    dismissStorageWarning,
    loadSharedSession,
    updateSettings,
  } = useApp()
  const { tab, navigate } = useHashRoute()
  const [shareDismissed, setShareDismissed] = useState(false)
  const [shareInfo] = useState(() => {
    const rawHash = window.location.hash
    const queryPart = rawHash.split('?')[1] ?? ''
    const token = new URLSearchParams(queryPart).get('plan')
    if (!token) return null
    return {
      payload: decodeShareToken(token, data.settings),
    }
  })
  const shareHandled = useRef(false)

  useEffect(() => {
    if (!shareInfo || shareHandled.current) return
    shareHandled.current = true
    const { payload } = shareInfo
    if (payload) {
      if (payload.dlc) {
        updateSettings({
          dlc: { ...data.settings.dlc, ...payload.dlc },
          ...(payload.unlockedDecorationIds
            ? { unlockedDecorationIds: payload.unlockedDecorationIds }
            : {}),
        })
      }
      loadSharedSession(payload.session)
    }
    history.replaceState(null, '', '#/calculator')
  }, [shareInfo, data.settings, loadSharedSession, updateSettings])

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', data.settings.display.reducedMotion)
  }, [data.settings.display.reducedMotion])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <a className="brand" href="#/calculator" aria-label="Graveyard Keeper Companion home">
            <span className="brand-mark">
              <BrandSkull />
            </span>
            <span className="brand-text">
              <span className="brand-title">Graveyard Keeper</span>
              <span className="brand-sub">Companion</span>
            </span>
          </a>
          <nav className="nav" aria-label="Main sections">
            {TABS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  className="nav-tab"
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                >
                  <Icon className="nav-icon" aria-hidden="true" />
                  {item.label}
                </button>
              )
            })}
          </nav>
          <div className="header-status" title="All data is stored in this browser">
            <span className={`status-dot ${saveStatus === 'error' ? 'error' : ''}`} />
            {saveStatus === 'error' ? 'Autosave unavailable' : 'Saved locally'}
          </div>
        </div>
      </header>

      <main className="app-main" id="main-content">
        {storageWarning ? (
          <div style={{ marginBottom: 15 }}>
            <Notice tone="warning" onDismiss={dismissStorageWarning}>
              {storageWarning}
            </Notice>
          </div>
        ) : null}
        {shareInfo && !shareDismissed ? (
          <div style={{ marginBottom: 15 }}>
            <Notice
              tone={shareInfo.payload ? 'success' : 'danger'}
              onDismiss={() => setShareDismissed(true)}
            >
              {shareInfo.payload
                ? `Loaded shared preparation “${shareInfo.payload.session.name}”.`
                : 'The shared preparation link was invalid or corrupted.'}
            </Notice>
          </div>
        ) : null}
        {tab === 'calculator' ? <CalculatorPage /> : null}
        {tab === 'organs' ? <OrganWorkshopPage /> : null}
        {tab === 'graveyard' ? <GraveyardPlannerPage /> : null}
        {tab === 'zombies' ? <ZombiesPage /> : null}
        {tab === 'knowledge' ? <KnowledgePage /> : null}
        {tab === 'settings' ? <SettingsPage /> : null}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            Unofficial fan-made companion. Not affiliated with Lazy Bear Games or tinyBuild. Game
            names and mechanics belong to their owners.
          </span>
          <span>
            Rules verified against game build 1.405<span className="footer-dot">·</span>
            No tracking<span className="footer-dot">·</span>Data stays in this browser
          </span>
        </div>
      </footer>
    </div>
  )
}

export function App() {
  return (
    <AppProvider>
      <AppFrame />
    </AppProvider>
  )
}
