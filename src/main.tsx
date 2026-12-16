import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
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
if ('serviceWorker' in navigator && import.meta.env.PROD) {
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={routerBasename}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
)
