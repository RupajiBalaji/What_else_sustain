import { useEffect, useState } from 'react'
import { getMistake } from '../content/index.js'

const pages = {
  '/': 'intro', '/profile': 'profile', '/hub': 'hub', '/find': 'finder',
  '/farm': 'mode_choice', '/farm/quick': 'game', '/farm/season': 'game',
  '/demo': 'game', '/teacher': 'teacher'
}

export function readRoute({ pathname, search }) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const [, group, id, extra] = path.split('/')
  const query = new URLSearchParams(search)
  if (path === '/' && (['quickplay', 'noFpsFallback', 'play', 'skipIntro'].some(k => query.get(k) === '1') ||
      ['1','true'].includes(query.get('demo')))) return { stage: 'game' }
  if (!extra && group === 'profile' && ['farmer','student','citizen','homemaker'].includes(id))
    return { stage: 'profile', role: id }
  if (!extra && group === 'activities' && getMistake(id)) return { stage: 'mistake_detail', id }
  if (!extra && group === 'play' && getMistake(id)?.simulation?.tier === 'mini') return { stage: 'minisim', id }
  if (group === 'lite' && ['game_home','game_farm','game_plastic','game_pledge','list','playing','badges','scorecard'].includes(id))
    return { stage: 'game', lite: id, scenario: extra }
  return { stage: pages[path] || 'intro' }
}

// Keep private drafts in this tab's memory. History entries contain only navigation metadata.
const drafts = new Map()
const key = () => crypto.randomUUID?.() ?? String(Math.random())
export function clearDrafts() {
  drafts.clear()
}

function current() {
  const meta = history.state?.wes || { key: key() }
  if (meta.target && !getMistake(meta.target)) delete meta.target
  if (!history.state?.wes) history.replaceState({ wes: meta }, '')
  if (!drafts.has(meta.key)) {
    drafts.set(meta.key, {})
    // A hard refresh discards questionnaire answers, so restart at a valid question.
    if (location.pathname === '/find' && location.search) history.replaceState({ wes: meta }, '', '/find')
  }
  if (drafts.size > 100) drafts.delete(drafts.keys().next().value)
  return { ...readRoute(location), ...meta, draft: drafts.get(meta.key) }
}

export function useNavigation() {
  const [page, setPage] = useState(current)
  useEffect(() => {
    const restore = () => setPage(current())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    if (location.hash) return
    const top = page.draft.scroll || 0
    window.scrollTo(0, top)
    if (!top) return
    const observer = new ResizeObserver(() => {
      if (document.documentElement.scrollHeight >= top + innerHeight) {
        window.scrollTo(0, top)
        observer.disconnect()
      }
    })
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [page.key])
  function go(path, options = {}) {
    page.draft.scroll = window.scrollY
    const meta = { key: key(), from: page.stage, target: options.target }
    if (path === '/farm/quick' && options.directPlay) meta.directPlay = true
    if (options.draft) drafts.set(meta.key, options.draft)
    if (options.replace) {
      meta.from = page.from
      history.replaceState({ wes: meta }, '', path)
    } else history.pushState({ wes: meta }, '', path)
    setPage(current())
  }
  function back(fallback = '/') {
    if (page.from) history.back()
    else go(fallback, { replace: true })
  }
  return { page, go, back }
}
