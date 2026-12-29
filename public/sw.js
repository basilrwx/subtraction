// Values replaced at build time by pwaPrecachePlugin in vite.config.ts
const CACHE_NAME = 'subtraction-pwa-__CACHE_VERSION__'
const PRECACHE_ASSETS = /* __PRECACHE_ASSETS__ */ []

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (name) => name.startsWith('subtraction-pwa-') && name !== CACHE_NAME,
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event

  if (request.method !== 'GET') {
    return
  }

  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') {
    return
  }

  // Network-first for page navigations so updates appear promptly when online,
  // falling back to the cached app shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME)
        return (
          (await cache.match('/')) ??
          (await cache.match('/index.html')) ??
          Response.error()
        )
      }),
    )
    return
  }

  // Cache-first for JS, CSS, icons, and the manifest.
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse
      }

      return fetch(request).then((networkResponse) => {
        if (networkResponse.ok && networkResponse.type === 'basic') {
          const responseCopy = networkResponse.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseCopy))
        }
        return networkResponse
      })
    }),
  )
})
