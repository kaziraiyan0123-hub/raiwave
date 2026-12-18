// Precision YouTube Music & Video Resolver
// Resolves any song metadata to its verified embeddable YouTube Video ID with strict title/artist/version matching.

export interface YouTubeLookupRequest {
  query?: string
  title?: string
  artist?: string
  durationSec?: number
}

interface StoredResolution {
  videoId: string
  ts: number
}

const memoryCache = new Map<string, string>()
const RESOLVE_CACHE_PREFIX = 'yt_resolved_v2_'
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 days

// Instant zero-delay verified catalog mappings for popular anthems & chart-toppers
const PREMAPPED_CATALOG: Record<string, string> = {
  'the weeknd - blinding lights': '4NRXx6U8ABQ',
  'taylor swift - anti-hero': 'b1kbLwvqugk',
  'daft punk - get lucky': '5NV6Rdv1a3w',
  'queen - bohemian rhapsody': 'fJ9rUzIMcZQ',
  'billie eilish - bad guy': 'DyDfgMOUjCI',
  'coldplay - viva la vida': 'dvgZkm1xWPE',
  'ed sheeran - shape of you': 'JGwWNGJdvx8',
  'michael jackson - billie jean': 'Zi_XLORDoEY',
  'post malone - fall apart': '7a66clRobKI',
  'post malone - circles': 'UYwF-jdcVjY',
  'kendrick lamar - not like us': 'H58vbez_m4E',
  'sabrina carpenter - espresso': 'eVli-tstM5E',
  'sabrina carpenter - please please please': 'cF1Na4AIecM',
  'chappell roan - good luck, babe!': '1RKqOmSkGgM',
  'billie eilish - birds of a feather': 'd5gf9dXHevw',
  'lady gaga - die with a smile': 'kPa7bsKwL-8',
  'bruno mars - die with a smile': 'kPa7bsKwL-8',
  'dua lipa - levitating': 'TUVcZfQe-Kw',
  'dua lipa - houdini': 'suAR1PYFNYA',
  'drake - rich flex': 'Fv63f_B4Fm0',
  "drake - god's plan": 'xpVfcZ0ZcFM',
  'eminem - houdini': '22tVWwmTie8',
  'sza - kill bill': 'mSRp_1uE3nE',
  'sza - snooze': '6uhDYJk_iPQ',
  'olivia rodrigo - vampire': 'RlPNh_PBZb4',
  'olivia rodrigo - drivers license': 'ZmDBbnmKpqQ',
  'harry styles - as it was': 'H5v3kku4y6Q',
  'the weeknd - starboy': '34Na4j8AVgA',
  'the weeknd - save your tears': 'XXYlFuWEuKI',
  'miley cyrus - flowers': 'G7KNmW9a75Y',
  'pritom hasan - bhenge porona ebhabe': '0KPtvk32ob0',
  'tahsan - prematal': 'EyBL9Jq1pxg',
  'prematal - tahsan': 'EyBL9Jq1pxg',
  'tahsan - alo': 'Bwf4trcMoMA',
  'alo - tahsan': 'Bwf4trcMoMA',
  'tahsan alo': 'Bwf4trcMoMA',
  'alo tahsan': 'Bwf4trcMoMA',
  'chris lake - beggin': '6i0HqJ1tRn8',
  'chris lake, aluna - beggin': '6i0HqJ1tRn8',
  'shei tumi - ayub bachchu': '04FxMouVtic',
  'ayub bachchu - shei tumi': '04FxMouVtic',
  'lrb - shei tumi': '04FxMouVtic',
  'shei tumi - lrb': '04FxMouVtic',
  'sidhu - shei tumi': 'DqVlwhZe4zc',
  'shei tumi - sidhu': 'DqVlwhZe4zc',
  'tanisha aziz - shei tumi': 'kYKzhFo2RKQ',
  'shei tumi - tanisha aziz': 'kYKzhFo2RKQ',
}

function normalizeKey(str: string): string {
  return str.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, '')
}

function cleanLookup(req: string | YouTubeLookupRequest): {
  query: string
  title: string
  artist: string
  durationSec: number
} {
  if (typeof req === 'string') {
    const q = req.trim()
    if (q.includes(' - ')) {
      const idx = q.indexOf(' - ')
      return {
        query: q,
        artist: q.slice(0, idx).trim(),
        title: q.slice(idx + 3).trim(),
        durationSec: 0,
      }
    }
    return { query: q, title: q, artist: '', durationSec: 0 }
  }
  const title = (req.title || '').trim()
  const artist = (req.artist || '').trim()
  const query = (req.query || (artist ? `${artist} - ${title}` : title)).trim()
  return {
    query,
    title,
    artist,
    durationSec: Math.round(req.durationSec || 0),
  }
}

export function invalidateResolvedVideoCache(req: string | YouTubeLookupRequest) {
  const { query, title, artist } = cleanLookup(req)
  const normKey = normalizeKey(artist || title ? `${artist}|${title}` : query)
  memoryCache.delete(`${normKey}_`)
  try {
    localStorage.removeItem(`${RESOLVE_CACHE_PREFIX}${normKey}`)
  } catch {
    // ignore
  }
}

export async function resolveYouTubeVideoId(
  queryOrReq: string | YouTubeLookupRequest,
  excludeIds: string[] = []
): Promise<string | null> {
  const { query, title, artist, durationSec } = cleanLookup(queryOrReq)
  if (!query && !title) return null

  const clean = query.toLowerCase()
  const artistTitleKey = artist && title ? `${artist.toLowerCase()} - ${title.toLowerCase()}` : clean
  const normQuery = normalizeKey(artist || title ? `${artist}|${title}` : query)

  // 1. Exact check in curated catalog only when not explicitly excluding that ID
  if (excludeIds.length === 0) {
    for (const [key, vid] of Object.entries(PREMAPPED_CATALOG)) {
      if (artistTitleKey === key || clean === key || normalizeKey(artistTitleKey) === normalizeKey(key)) {
        return vid
      }
    }
  }

  // 2. In-memory verified cache
  const cacheKey = `${normQuery}_${excludeIds.slice().sort().join('_')}`
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!
  }

  // 3. Versioned persisted cache with TTL
  if (excludeIds.length === 0) {
    try {
      const saved = localStorage.getItem(`${RESOLVE_CACHE_PREFIX}${normQuery}`)
      if (saved) {
        const parsed = JSON.parse(saved) as StoredResolution
        if (parsed?.videoId && typeof parsed.ts === 'number' && Date.now() - parsed.ts < CACHE_TTL_MS) {
          memoryCache.set(cacheKey, parsed.videoId)
          return parsed.videoId
        }
      }
    } catch {
      // ignore invalid legacy entries
    }
  }

  const params = new URLSearchParams()
  params.set('q', query)
  if (title) params.set('title', title)
  if (artist) params.set('artist', artist)
  if (durationSec > 0) params.set('duration', String(durationSec))
  if (excludeIds.length > 0) params.set('exclude', excludeIds.join(','))

  const qs = params.toString()
  const endpoints = [`/api/yt-resolve?${qs}`, `https://raiwave.vercel.app/api/yt-resolve?${qs}`]

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      })
      if (res.ok) {
        const data = (await res.json()) as { videoId?: string }
        if (data.videoId && !excludeIds.includes(data.videoId)) {
          memoryCache.set(cacheKey, data.videoId)
          try {
            if (excludeIds.length === 0) {
              localStorage.setItem(
                `${RESOLVE_CACHE_PREFIX}${normQuery}`,
                JSON.stringify({ videoId: data.videoId, ts: Date.now() })
              )
            }
          } catch {}
          return data.videoId
        }
      }
    } catch {
      // try next endpoint
    }
  }

  return null
}
