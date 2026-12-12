import { useEffect, useState } from 'react'

export type TabId = 'calculator' | 'organs' | 'graveyard' | 'zombies' | 'knowledge' | 'settings'

const TAB_IDS: TabId[] = ['calculator', 'organs', 'graveyard', 'zombies', 'knowledge', 'settings']

export interface HashRoute {
  tab: TabId
  query: URLSearchParams
}

function parseHash(hash: string): HashRoute {
  const raw = hash.replace(/^#\/?/, '')
  const [tabPart, queryPart = ''] = raw.split('?')
  const tab = TAB_IDS.includes(tabPart as TabId) ? (tabPart as TabId) : 'calculator'
  return { tab, query: new URLSearchParams(queryPart) }
}

export function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash)

  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    if (!window.location.hash) {
      history.replaceState(null, '', '#/calculator')
    }
  }, [])

  const route = parseHash(hash)

  const navigate = (tab: TabId) => {
    if (window.location.hash === `#/${tab}`) return
    window.location.hash = `#/${tab}`
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return { ...route, navigate }
}
