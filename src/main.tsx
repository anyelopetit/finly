import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { subscribeToRateHistory, useDataStore } from '@/store/dataStore'
import { readStoredRecovery } from '@/store/workspaceStorage'
import { saveLocalFile } from '@/lib/csv'
import { installDiagnosticListeners } from '@/lib/diagnostics'
import { PwaUpdateProvider } from '@/components/common/PwaUpdateNotice'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
})

const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

const root = ReactDOM.createRoot(document.getElementById('root')!)
installDiagnosticListeners()

function SaveNotice() {
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => {
    const onFailure = () => setFailed(true)
    const onSaved = () => setFailed(false)
    window.addEventListener('finly-book-save-failed', onFailure)
    window.addEventListener('finly-book-saved', onSaved)
    return () => {
      window.removeEventListener('finly-book-save-failed', onFailure)
      window.removeEventListener('finly-book-saved', onSaved)
    }
  }, [])
  if (!failed) return null
  return <aside role="alert" className="sticky top-0 z-50 bg-surface-container-lowest p-4 shadow-lg text-on-surface">
    No se pudo guardar el libro. Mantén esta página abierta y libera espacio antes de reintentar.
    <button className="ml-2 font-bold text-primary" onClick={() => useDataStore.setState({})}>Reintentar</button>
  </aside>
}

function RecoveryScreen() {
  const [notice, setNotice] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  let keys: string[] = []
  try {
    keys = Object.keys(localStorage).filter((key) => key.startsWith('finly-storage-recovery-') || key === 'finly-local-storage-data')
  } catch { /* El navegador puede bloquear el almacenamiento local. */ }
  const download = async (key?: string) => {
    setSaving(true)
    try {
      const raw = key ? localStorage.getItem(key) : await readStoredRecovery()
      if (!raw) { setNotice('No hay una copia disponible en ese almacenamiento.'); return }
      setNotice(await saveLocalFile('finly-libro-recuperacion.json', raw, 'application/json'))
    } catch { setNotice('No se pudo guardar la copia. Revisa el espacio disponible y vuelve a intentar.') }
    finally { setSaving(false) }
  }
  return <main className="space-y-4 p-6 text-on-surface">
    <h1>No se pudo abrir tu libro</h1>
    <p>Conserva una copia de los datos originales antes de volver a intentar.</p>
    <button disabled={saving} className="min-h-12 rounded-xl bg-primary px-4 text-white" onClick={() => void download()}>
      Guardar libro local de recuperación
    </button>
    {keys.map((key, index) => <button key={key} disabled={saving}
      className="block min-h-12 rounded-xl border px-4 text-primary" onClick={() => void download(key)}>
      Guardar copia de recuperación {index + 1}
    </button>)}
    {notice && <p role="status">{notice}</p>}
    <button className="min-h-12 rounded-xl border px-4 text-primary" onClick={() => window.location.reload()}>Reintentar</button>
  </main>
}

async function start() {
  await useDataStore.persist.rehydrate()
  if (!useDataStore.persist.hasHydrated()) {
    root.render(<RecoveryScreen />)
    return
  }
  window.addEventListener('storage', (event) => {
    if (event.key === 'finly-book-erased') location.reload()
  })
  subscribeToRateHistory()
  root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={routerBasename}>
        <SaveNotice />
        <PwaUpdateProvider>
          <App />
        </PwaUpdateProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
  )
}

void start()
