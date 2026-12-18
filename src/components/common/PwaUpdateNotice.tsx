import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import { RefreshCw } from 'lucide-react'

const UpdateContext = createContext<{ update: () => void; dismiss: () => void } | null>(null)

export function PwaUpdateProvider({ children }: { children: ReactNode }) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const reloadListener = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return
    let disposed = false
    let registered: ServiceWorkerRegistration | undefined
    let installing: ServiceWorker | null = null

    const offerUpdate = () => {
      if (!disposed && registered?.waiting && navigator.serviceWorker.controller) setRegistration(registered)
    }
    const onStateChange = () => {
      if (installing?.state === 'installed') offerUpdate()
    }
    const onUpdateFound = () => {
      installing?.removeEventListener('statechange', onStateChange)
      installing = registered?.installing ?? null
      installing?.addEventListener('statechange', onStateChange)
    }

    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((result) => {
      if (disposed) return
      registered = result
      registered.addEventListener('updatefound', onUpdateFound)
      if (registered.installing) onUpdateFound()
      offerUpdate()
    }).catch(() => {
      // La aplicación sigue funcionando sin el service worker.
    })

    return () => {
      disposed = true
      registered?.removeEventListener('updatefound', onUpdateFound)
      installing?.removeEventListener('statechange', onStateChange)
      if (reloadListener.current) {
        navigator.serviceWorker.removeEventListener('controllerchange', reloadListener.current)
        reloadListener.current = null
      }
    }
  }, [])

  function update() {
    const waiting = registration?.waiting
    if (!waiting) {
      setRegistration(null)
      return
    }
    const reload = () => window.location.reload()
    reloadListener.current = reload
    navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
    waiting.postMessage('SKIP_WAITING')
  }

  return (
    <UpdateContext.Provider value={registration ? { update, dismiss: () => setRegistration(null) } : null}>
      {children}
    </UpdateContext.Provider>
  )
}

export function PwaUpdateNotice() {
  const actions = useContext(UpdateContext)
  if (!actions) return null

  return (
    <aside
      aria-label="Actualización de Finly"
      className="my-4 w-full rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 text-on-surface"
    >
      <div role="status" aria-live="polite" className="flex items-start gap-3">
        <RefreshCw aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="font-bold">Hay una actualización de Finly</p>
          <p className="mt-1 text-sm text-on-surface-variant">Termina lo que estás haciendo y actualiza cuando quieras.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={actions.dismiss} className="min-h-12 rounded-xl px-4 font-semibold text-on-surface-variant focus-visible:outline focus-visible:outline-2">
          Más tarde
        </button>
        <button type="button" onClick={actions.update} className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-on-primary focus-visible:outline focus-visible:outline-2">
          Actualizar
        </button>
      </div>
    </aside>
  )
}
