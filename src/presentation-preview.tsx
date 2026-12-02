import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { ContributeModal } from './features/savings/components/ContributeModal'
import { useDataStore, useCurrencyStore } from './store'
import { DEMO_GOALS } from './lib/demoData'
import './index.css'

const client = new QueryClient()
const initialData = useDataStore.getState()
const goalId = 'goal-2'
const send = (data: object) => window.parent.postMessage({ from: 'finly-preview', ...data }, location.origin)
// Keep the exchange rate and the example consistent throughout the talk.
useCurrencyStore.setState({ exchangeRate: 924.35, lastSyncAt: new Date().toISOString() })

function Preview() {
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const [revision, setRevision] = useState(0)
  const [draft, setDraft] = useState<number | null>(null)
  useEffect(() => {
    let pending = 0
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.from !== 'finly-deck') return
      const { route, focus, reset, contribution } = event.data
      if (!['/', '/movimientos', '/movimientos/tx-2', '/analisis', '/metas', '/metas/goal-2'].includes(route)) return
      window.clearTimeout(pending)
      if (reset) useDataStore.setState(initialData)
      const goal = useDataStore.getState().goals.find(g => g.id === goalId)
      const alreadySaved = goal?.contributions?.reduce((sum, c) => sum + c.amount, 0) ?? 0
      if (Number.isFinite(contribution) && contribution >= 0 && Math.abs(alreadySaved - Math.round((180 + contribution) * 100)) > 1) {
        useDataStore.setState({ goals: structuredClone(DEMO_GOALS) })
        if (contribution) useDataStore.getState().addGoalContribution(goalId, Math.round(contribution * 100), 'Margarita')
      }
      setDraft(Number.isFinite(event.data.draft) ? event.data.draft : null)
      setRevision(v => v + 1)
      navigateRef.current(route)
      pending = window.setTimeout(() => {
        if (!focus) window.scrollTo(0, 0)
        const target = [...document.querySelectorAll('h2,h3,p,span')].find(node => node.textContent?.trim() === focus)
        if (target) {
          // Scroll the phone, keeping the presenter’s page in place.
          for (let parent = target.parentElement; parent; parent = parent.parentElement) {
            if (parent.scrollWidth > parent.clientWidth && getComputedStyle(parent).overflowX === 'auto') {
              parent.scrollLeft += target.getBoundingClientRect().left - parent.getBoundingClientRect().left - parent.clientWidth / 3
            }
          }
          window.scrollTo(0, window.scrollY + target.getBoundingClientRect().top - window.innerHeight * .32)
        }
        send({ mounted: event.data.visit })
      }, 300)
    }
    const unsub = useDataStore.subscribe((state, previous) => {
      if (state.goals === previous.goals) return
      const total = state.goals.find(goal => goal.id === goalId)?.contributions?.reduce((sum, c) => sum + c.amount, 0)
      if (total !== undefined) send({ total })
    })
    const forwardKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]') || event.altKey || event.metaKey || event.ctrlKey) return
      if (['Escape', 'n'].includes(event.key)) send({ key: event.key })
    }
    window.addEventListener('keydown', forwardKey)
    window.addEventListener('message', receive)
    send({ ready: true })
    return () => {window.removeEventListener('keydown', forwardKey); window.removeEventListener('message', receive); window.clearTimeout(pending); unsub()}
  }, [])
  return <>
    <App key={revision} />
    {draft !== null && <ContributeModal key={'draft-' + revision} initialAmount={String(draft)} goalId={goalId}
      onClose={() => { setDraft(null); send({ formClosed: true }) }} onContribute={useDataStore.getState().addGoalContribution} />}
  </>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><MemoryRouter><Preview /></MemoryRouter></QueryClientProvider>)
