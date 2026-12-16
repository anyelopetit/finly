const PRECACHE = /* PRECACHE */ []
const OCR_ASSETS = /* OCR_ASSETS */ []
const CACHE_PREFIX = 'finly-shell-' + self.registration.scope + '-'
const CACHE_NAME = CACHE_PREFIX + 'PRECACHE_VERSION'
const INDEX_URL = new URL('index.html', self.registration.scope).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(PRECACHE.map((path) => new URL(path, self.registration.scope).href))
    )
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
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
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (!url.href.startsWith(self.registration.scope) || url.pathname.includes('/api/')) return

  if (OCR_ASSETS.some((path) => new URL(path, self.registration.scope).href === url.href)) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone()).catch(() => {})
      return response
    }))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => (await cache.match(INDEX_URL, { ignoreVary: true })) || fetch(request))
    )
    return
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => (await cache.match(request.url, { ignoreVary: true })) || fetch(request))
  )
})
