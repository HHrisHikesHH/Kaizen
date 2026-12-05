/*
 * Kaizen service worker: lets the app open with no network.
 *
 * - Pages: network first (so a new deploy shows up on the next online open),
 *   falling back to the last saved copy.
 * - Built files (/assets/…): saved when first seen, then served from the cache.
 *   Their names change with every build, so a saved copy is never stale.
 * - Google Fonts: saved as they load, refreshed in the background.
 * - Journal data is never touched: it lives in browser storage, not here.
 */
const CACHE = 'kaizen-shell-v1'
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']
const BASE = new URL('./', self.location).pathname // "/Kaizen/" on Pages
const INDEX = new URL('./', self.location).href

const STATIC = ['icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'manifest.webmanifest', 'diya.svg']
  .map((p) => new URL(p, self.location).href)

/** Fetch the page, keep it, keep every built file it (and its script) names, drop built files no longer named. */
async function refreshShell() {
  const cache = await caches.open(CACHE)
  const res = await fetch(INDEX, { cache: 'no-store' })
  if (!res.ok) return
  const html = await res.clone().text()
  await cache.put(INDEX, res)
  const wanted = new Set(
    [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], INDEX).href)
  )
  const save = async (url) => {
    if (await cache.match(url)) return
    const r = await fetch(url)
    if (r.ok) await cache.put(url, r)
  }
  await Promise.all([...wanted].map(save))
  // Files the app imports (the diya video, images) are named only inside the script.
  for (const url of [...wanted].filter((u) => u.endsWith('.js'))) {
    const js = await (await cache.match(url)).text()
    for (const m of js.matchAll(/[\w/.-]*assets\/[\w.-]+\.(?:mp4|webm|png|jpe?g|svg|woff2?)/g)) {
      wanted.add(new URL(m[0], INDEX).href)
    }
  }
  await Promise.all([...wanted].map((u) => save(u).catch(() => {})))
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname.startsWith(`${BASE}assets/`) && !wanted.has(req.url)) await cache.delete(req)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await Promise.all(STATIC.map((u) => cache.add(u).catch(() => {})))
    await refreshShell().catch(() => {})
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kaizen-') && k !== CACHE) await caches.delete(k)
    await self.clients.claim()
  })())
})

/** Answer a Range request (video) from a saved full copy. */
async function rangeFrom(res, rangeHeader) {
  const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '')
  if (!m) return res
  const buf = await res.arrayBuffer()
  const start = m[1] ? parseInt(m[1], 10) : 0
  const end = m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
    },
  })
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith((async () => {
      try {
        const res = await fetch(req)
        if (res.ok) event.waitUntil(refreshShell().catch(() => {}))
        return res
      } catch {
        return (await caches.match(INDEX)) || Response.error()
      }
    })())
    return
  }

  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(req)
      const update = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r }).catch(() => null)
      if (saved) { event.waitUntil(update); return saved }
      return (await update) || Response.error()
    })())
    return
  }

  if (url.origin === self.location.origin && url.pathname.startsWith(BASE)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(url.href)
      const isAsset = url.pathname.startsWith(`${BASE}assets/`)
      if (saved) {
        return req.headers.has('range') ? rangeFrom(saved, req.headers.get('range')) : saved
      }
      try {
        // Ask for the whole file so it can be saved even when a player asks for a range.
        const res = await fetch(isAsset && req.headers.has('range') ? url.href : req)
        if (res.ok && (isAsset || STATIC.includes(url.href))) {
          await cache.put(url.href, res.clone())
          if (req.headers.has('range')) return rangeFrom(res, req.headers.get('range'))
        }
        return res
      } catch {
        return Response.error()
      }
    })())
  }
})
