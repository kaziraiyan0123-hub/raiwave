// RAIWAVE Service Worker for Offline PWA & Seamless Over-The-Air Asset Updates
const RAW_STAMP = '__RAIWAVE_SW_CACHE__'
const CACHE_NAME = RAW_STAMP.startsWith('__RAIWAVE') ? 'raiwave-v2.0.0-dev' : RAW_STAMP
const CORE_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
]

// Message listener for instant OTA activation and background asset pre-caching
self.addEventListener('message', (event) => {
  const data = event.data
  if (!data) return

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting()
    return
  }

  if (data.type === 'PRECACHE_ASSETS' && Array.isArray(data.urls)) {
    const urls = data.urls.filter((u) => typeof u === 'string' && u.startsWith('/'))
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await Promise.all(
          urls.map(async (url) => {
            try {
              const res = await fetch(url, { cache: 'reload' })
              if (res && res.ok) {
                await cache.put(url, res)
              }
            } catch {
              // Ignore individual prefetch failure cleanly
            }
          })
        )
      })
    )
  }
})

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        CORE_SHELL_ASSETS.map((url) =>
          fetch(url, { cache: 'no-cache' })
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    })
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key)
          }
          return null
        })
      )
    })
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const reqUrl = new URL(event.request.url)
  if (reqUrl.origin !== self.location.origin) return

  // NEVER cache OTA manifest, Service Worker script, API calls, or native downloads
  if (
    reqUrl.pathname === '/version.json' ||
    reqUrl.pathname === '/sw.js' ||
    reqUrl.pathname.startsWith('/api/') ||
    reqUrl.pathname.endsWith('.apk') ||
    reqUrl.pathname.endsWith('.exe')
  ) {
    return
  }

  // NETWORK-FIRST (with HTTP cache bypass) for HTML documents & SPA navigation
  if (event.request.mode === 'navigate' || event.request.destination === 'document' || reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache).catch(() => {}))
          }
          return networkResponse
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/index.html')))
    )
    return
  }

  // Hashed immutable Vite assets (/assets/...): Cache-First for speed, network fallback
  if (reqUrl.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const copy = networkResponse.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy).catch(() => {}))
          }
          return networkResponse
        })
      })
    )
    return
  }

  // Stale-While-Revalidate for unhashed icons/manifest
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache).catch(() => {}))
          }
          return networkResponse
        })
        .catch(() => cachedResponse)

      return cachedResponse || fetchPromise
    })
  )
})
