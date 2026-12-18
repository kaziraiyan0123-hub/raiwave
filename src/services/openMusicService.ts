import type { Track } from '../types'

const OPEN_TRACKS_CACHE_KEY = 'raiwave_open_tracks_cache_v1'
const CACHE_TTL_MS = 1000 * 60 * 30 // 30 minutes

interface OpenCacheEntry {
  tracks: Track[]
  fetchedAt: number
}

function readCache(queryKey: string): Track[] | null {
  try {
    const raw = localStorage.getItem(OPEN_TRACKS_CACHE_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, OpenCacheEntry>
    const hit = map[queryKey]
    if (!hit || !Array.isArray(hit.tracks) || Date.now() - hit.fetchedAt > CACHE_TTL_MS) {
      return null
    }
    return hit.tracks
  } catch {
    return null
  }
}

function writeCache(queryKey: string, tracks: Track[]): void {
  try {
    const raw = localStorage.getItem(OPEN_TRACKS_CACHE_KEY)
    const map = raw ? (JSON.parse(raw) as Record<string, OpenCacheEntry>) : {}
    map[queryKey] = { tracks, fetchedAt: Date.now() }
    const keys = Object.keys(map)
    if (keys.length > 10) {
      delete map[keys[0]]
    }
    localStorage.setItem(OPEN_TRACKS_CACHE_KEY, JSON.stringify(map))
  } catch {}
}

async function fetchDirectAudiusFallback(query: string, limit: number): Promise<Track[]> {
  try {
    const endpoint = query
      ? `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=RAIWAVE&limit=40`
      : `https://api.audius.co/v1/tracks/trending?app_name=RAIWAVE&limit=100`
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return []
    const json = (await res.json()) as {
      data?: Array<{
        id: string
        title: string
        duration?: number
        genre?: string
        mood?: string
        release_date?: string
        is_downloadable?: boolean
        artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string }
        user?: { name?: string; handle?: string }
      }>
    }
    const items = Array.isArray(json.data) ? json.data : []
    const out: Track[] = []
    for (const item of items) {
      if (!item?.id || !item?.title || item.is_downloadable !== true) continue
      const artist = item.user?.name?.trim() || item.user?.handle?.trim()
      if (!artist) continue
      const yearMatch = item.release_date?.match(/\b(19\d\d|20\d\d)\b/)
      out.push({
        id: `open-audius-${item.id}`,
        title: item.title.trim(),
        artist,
        album: `${artist} (Open Release)`,
        duration: item.duration && item.duration > 10 ? Math.round(item.duration) : 180,
        coverUrl: item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'] || '',
        audioUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=RAIWAVE`,
        source: 'open',
        genre: item.genre?.trim() || item.mood?.trim() || 'Independent',
        releaseYear: yearMatch ? Number(yearMatch[1]) : new Date().getFullYear(),
        isOfflineAvailable: true,
        color: '#8B5CF6',
        license: 'Free Download • Artist-Authorized Release',
      })
      if (out.length >= limit) break
    }
    return out
  } catch {
    return []
  }
}

export const openMusicService = {
  async fetchDownloadableTracks(query = '', limit = 14, forceRefresh = false): Promise<Track[]> {
    const key = `${query.trim().toLowerCase() || 'trending'}::${limit}`
    if (!forceRefresh) {
      const cached = readCache(key)
      if (cached && cached.length > 0) return cached
    }

    try {
      const params = new URLSearchParams({ limit: String(limit) })
      if (query.trim()) params.set('q', query.trim())

      const res = await fetch(`/api/open-tracks?${params.toString()}`, {
        signal: AbortSignal.timeout(9000),
      })
      if (res.ok) {
        const data = (await res.json()) as { tracks?: Track[] }
        if (Array.isArray(data.tracks) && data.tracks.length > 0) {
          writeCache(key, data.tracks)
          return data.tracks
        }
      }
    } catch {
      // Fallback to direct CORS-enabled Audius endpoint
    }

    const direct = await fetchDirectAudiusFallback(query.trim(), limit)
    if (direct.length > 0) {
      writeCache(key, direct)
    }
    return direct
  },
}
