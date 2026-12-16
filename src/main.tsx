import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { subscribeToRateHistory, useDataStore } from '@/store/dataStore'
import { readStoredRecovery } from '@/store/workspaceStorage'
import { installDiagnosticListeners } from '@/lib/diagnostics'
import { Capacitor } from '@capacitor/core'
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

// Offline shell. Registered only in production builds so dev reloads are never
// served from a stale cache.
if ('serviceWorker' in navigator && import.meta.env.PROD && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((registration) => {
        const offerUpdate = () => {
          if (!registration.waiting || !navigator.serviceWorker.controller) return
          if (window.confirm('Hay una actualización de Finly. Guarda tus cambios antes de actualizar. ¿Actualizar ahora?')) {
            navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
            registration.waiting.postMessage('SKIP_WAITING')
          }
        }
        offerUpdate()
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed') offerUpdate()
          })
        })
      })
      .catch(() => {
        // Offline support is progressive; the app still works online.
      })
  })
}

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
  return <aside role="alert" className="fixed bottom-20 left-4 right-4 z-50 rounded-xl bg-surface-container-lowest p-4 shadow-lg text-on-surface">
    No se pudo guardar el libro. Mantén esta página abierta y libera espacio antes de reintentar.
    <button className="ml-2 font-bold text-primary" onClick={() => useDataStore.setState({})}>Reintentar</button>
  </aside>
}

async function start() {
  await useDataStore.persist.rehydrate()
  if (!useDataStore.persist.hasHydrated()) {
    root.render(
      <main className="p-6 text-on-surface">
        <h1>No se pudo abrir tu libro</h1>
        <p>Conserva una copia de los datos originales antes de volver a intentar.</p>
        <button onClick={async () => {
          const raw = await readStoredRecovery().catch(() => null)
          if (!raw) return
          const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
          const link = document.createElement('a')
          link.href = url
          link.download = 'finly-libro-recuperacion.json'
          link.click()
          URL.revokeObjectURL(url)
        }}>Descargar libro local de recuperación</button>
        {Object.keys(localStorage).filter((key) => key.startsWith('finly-storage-recovery-') || key === 'finly-local-storage-data').map((key) => (
          <button key={key} onClick={() => {
            const url = URL.createObjectURL(new Blob([localStorage.getItem(key) || ''], { type: 'application/json' }))
            const link = document.createElement('a')
            link.href = url
            link.download = `${key}.json`
            link.click()
            URL.revokeObjectURL(url)
          }}>Descargar copia de recuperación</button>
        ))}
        <button onClick={() => window.location.reload()}>Reintentar</button>
      </main>
    )
    return
  }
  subscribeToRateHistory()
  root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={routerBasename}>
        <App />
        <SaveNotice />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
  )
}

void start()
