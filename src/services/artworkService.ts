import { getNetworkState, getOptimizedArtworkUrl } from '../utils/networkImage'

const ARTWORK_CACHE_KEY = 'raiwave_artwork_cache_v1'
const ARTWORK_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
const MAX_CACHE_ENTRIES = 260

interface CachedArtworkEntry {
  url: string // '' denotes confirmed miss so we avoid spamming retries
  ts: number
}

const memCache = new Map<string, CachedArtworkEntry>()
const inFlight = new Map<string, Promise<string>>()
const knownBrokenUrls = new Set<string>()

function norm(s: string | undefined): string {
  return (s || '')
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function makeCacheKey(title: string, artist: string, album?: string): string {
  return `${norm(artist)}|${norm(title)}|${norm(album)}`
}

export function isInvalidOrPlaceholderArtworkUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return true
  const trimmed = url.trim()
  if (!trimmed) return true
  if (knownBrokenUrls.has(trimmed)) return true
  // Reject generic stock Unsplash photo fallbacks and default YT empty markers
  if (trimmed.includes('images.unsplash.com/photo-1511671782779')) return true
  if (/no_thumbnail|yt_default|default_avatar/i.test(trimmed)) return true
  return false
}

export function isYouTubeTombstoneImage(img: HTMLImageElement, srcUrl: string): boolean {
  if (!srcUrl || !/ytimg\.com|youtube\.com/i.test(srcUrl)) return false
  // YouTube returns a 120x90 gray [...] tombstone JPEG when a video thumbnail does not exist
  return img.naturalWidth === 120 && img.naturalHeight === 90
}

export function markArtworkUrlBroken(url?: string | null): void {
  if (url && typeof url === 'string' && url.trim()) {
    knownBrokenUrls.add(url.trim())
  }
}

function readPersistentCache(): Record<string, CachedArtworkEntry> {
  try {
    const raw = localStorage.getItem(ARTWORK_CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CachedArtworkEntry>) : {}
  } catch {
    return {}
  }
}

function writePersistentCache(key: string, entry: CachedArtworkEntry): void {
  try {
    const store = readPersistentCache()
    store[key] = entry
    const keys = Object.keys(store)
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => (store[a]?.ts || 0) - (store[b]?.ts || 0))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((oldKey) => delete store[oldKey])
    }
    localStorage.setItem(ARTWORK_CACHE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors
  }
}

function scoreItunesArtworkCandidate(
  item: {
    trackName?: string
    artistName?: string
    collectionName?: string
    artworkUrl100?: string
  },
  targetTitle: string,
  targetArtist: string,
  targetAlbum?: string
): number {
  if (!item.artworkUrl100) return -1
  const cTitle = norm(item.trackName)
  const cArtist = norm(item.artistName)
  const cAlbum = norm(item.collectionName)
  const tTitle = norm(targetTitle)
  const tArtist = norm(targetArtist)
  const tAlbum = norm(targetAlbum)

  let score = 0
  if (tTitle && cTitle) {
    if (cTitle === tTitle) score += 80
    else if (cTitle.includes(tTitle) || tTitle.includes(cTitle)) score += 50
    else {
      const tWords = tTitle.split(' ').filter((w) => w.length >= 2)
      const hits = tWords.filter((w) => cTitle.includes(w)).length
      if (hits === 0) return -1
      score += hits * 18
    }
  }

  if (tArtist && cArtist) {
    const primaryArtist = tArtist.split(/\s*(?:feat|ft|&|,)\s*/)[0].trim()
    if (cArtist === tArtist || cArtist === primaryArtist) score += 70
    else if (cArtist.includes(primaryArtist) || primaryArtist.includes(cArtist)) score += 45
    else {
      const aWords = primaryArtist.split(' ').filter((w) => w.length >= 2)
      const hits = aWords.filter((w) => cArtist.includes(w)).length
      score += hits > 0 ? hits * 15 : -25
    }
  }

  if (tAlbum && cAlbum && !/^(single|top result|album|music)$/i.test(tAlbum)) {
    if (cAlbum === tAlbum) score += 40
    else if (cAlbum.includes(tAlbum) || tAlbum.includes(cAlbum)) score += 20
  }

  return score
}

export const artworkService = {
  getCachedArtwork(title: string, artist: string, album?: string): string | null {
    const key = makeCacheKey(title, artist, album)
    const now = Date.now()
    const mem = memCache.get(key)
    if (mem && now - mem.ts < ARTWORK_CACHE_TTL_MS) {
      return mem.url
    }
    const store = readPersistentCache()
    const disk = store[key]
    if (disk && now - disk.ts < ARTWORK_CACHE_TTL_MS) {
      memCache.set(key, disk)
      return disk.url
    }
    return null
  },

  async resolveTrackArtwork(meta: {
    title: string
    artist: string
    album?: string
    currentCoverUrl?: string
    size?: 'thumb' | 'card' | 'hero'
  }): Promise<string> {
    const size = meta.size || 'card'
    const cleanTitle = (meta.title || '').trim()
    const cleanArtist = (meta.artist || '').trim()
    const cleanAlbum = (meta.album || '').trim()

    if (!cleanTitle) return ''

    // Check cache first
    const cached = this.getCachedArtwork(cleanTitle, cleanArtist, cleanAlbum)
    if (cached !== null) {
      if (!cached) return ''
      return getOptimizedArtworkUrl(cached, size)
    }

    const net = getNetworkState()
    if (!net.isOnline) {
      return ''
    }

    const key = makeCacheKey(cleanTitle, cleanArtist, cleanAlbum)
    const existing = inFlight.get(key)
    if (existing) {
      const resolved = await existing
      return resolved ? getOptimizedArtworkUrl(resolved, size) : ''
    }

    const task = (async (): Promise<string> => {
      try {
        const primaryArtist = cleanArtist.split(/\s*(?:,|feat\.?|ft\.?|&|×)\s*/i)[0].trim()
        const strippedTitle = cleanTitle
          .replace(/\(.*?\)|\[.*?\]/g, ' ')
          .split(/[|•]/)[0]
          .replace(/\s+/g, ' ')
          .trim()

        const queryTerms = [
          primaryArtist && !/^(artist|various artists|unknown artist)$/i.test(primaryArtist)
            ? `${primaryArtist} ${strippedTitle}`
            : strippedTitle,
        ]
        if (cleanAlbum && !/^(single|top result|album|music|universal stream)$/i.test(cleanAlbum)) {
          queryTerms.push(`${primaryArtist} ${cleanAlbum}`)
        }

        let bestUrl = ''
        let bestScore = 35 // Require a credible match before picking artwork

        for (const term of queryTerms) {
          if (!term) continue
          const res = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=6`,
            { signal: AbortSignal.timeout(4500) }
          )
          if (!res.ok) continue
          const json = (await res.json()) as {
            results?: Array<{
              trackName?: string
              artistName?: string
              collectionName?: string
              artworkUrl100?: string
            }>
          }

          for (const item of json.results || []) {
            const sc = scoreItunesArtworkCandidate(item, strippedTitle, primaryArtist, cleanAlbum)
            if (sc > bestScore && item.artworkUrl100) {
              bestScore = sc
              bestUrl = item.artworkUrl100.replace('100x100bb', '600x600bb')
            }
          }
          if (bestScore >= 110) break
        }

        const entry: CachedArtworkEntry = { url: bestUrl, ts: Date.now() }
        memCache.set(key, entry)
        writePersistentCache(key, entry)
        return bestUrl
      } catch {
        return ''
      } finally {
        inFlight.delete(key)
      }
    })()

    inFlight.set(key, task)
    const finalUrl = await task
    return finalUrl ? getOptimizedArtworkUrl(finalUrl, size) : ''
  },
}
