/* ============================================================
   Finly — Service Worker
   Local-first offline shell. App assets are cached on first use;
   /api/* always goes to the network so rates are never stale by
   the service worker (the app keeps its own historical snapshot).
   ============================================================ */

const ASSETS_CACHE = 'finly-assets-v1'
const SHELL_CACHE = 'finly-shell-v1'
const CACHE_PREFIX = 'finly-'
const INDEX_URL = new URL('index.html', self.registration.scope).href

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith(CACHE_PREFIX) &&
              key !== ASSETS_CACHE &&
              key !== SHELL_CACHE
          )
          .map((key) => caches.delete(key))
      )
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Never cache the rate proxy: the app stores its own frozen snapshots.
  if (url.pathname.includes('/api/')) return

  // App navigations: network first, cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          const cache = await caches.open(SHELL_CACHE)
          cache.put(INDEX_URL, response.clone())
          return response
        } catch {
          const cache = await caches.open(SHELL_CACHE)
          const cached = await cache.match(INDEX_URL)
          return cached || Response.error()
        }
      })()
    )
    return
  }

  // Static assets (hashed JS/CSS, icons): cache first, then network.
  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSETS_CACHE)
      const cached = await cache.match(request)
      if (cached) return cached

      try {
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response
      } catch {
        return cached || Response.error()
      }
    })()
  )
})
