/**
 * Serverless Endpoint: /api/open-tracks
 * Discovers legitimate open-licensed & artist-authorized free downloadable full-length tracks
 * (Audius `is_downloadable: true` catalog) for genuine offline download & playback.
 */

interface AudiusTrack {
  id: string
  title: string
  duration?: number
  genre?: string
  mood?: string
  release_date?: string
  is_downloadable?: boolean
  artwork?: {
    '150x150'?: string
    '480x480'?: string
    '1000x1000'?: string
  }
  user?: {
    id?: string
    name?: string
    handle?: string
    is_verified?: boolean
  }
}

interface NormalizedOpenTrack {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  coverUrl: string
  audioUrl: string
  source: 'open'
  genre: string
  releaseYear: number
  isOfflineAvailable: boolean
  color?: string
  license: string
}

const GENRE_COLORS = ['#8B5CF6', '#EC4899', '#06B6D4', '#10B981', '#F59E0B']

function normalizeAudiusTrack(item: AudiusTrack, idx: number): NormalizedOpenTrack | null {
  if (!item?.id || !item?.title || item.is_downloadable !== true) return null
  const artist = item.user?.name?.trim() || item.user?.handle?.trim()
  if (!artist) return null

  const coverUrl =
    item.artwork?.['480x480'] ||
    item.artwork?.['1000x1000'] ||
    item.artwork?.['150x150'] ||
    ''

  const yearMatch = item.release_date?.match(/\b(19\d\d|20\d\d)\b/)
  const releaseYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear()
  const duration = item.duration && item.duration > 10 ? Math.round(item.duration) : 180

  return {
    id: `open-audius-${item.id}`,
    title: item.title.trim(),
    artist,
    album: `${artist} (Open Release)`,
    duration,
    coverUrl,
    audioUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=RAIWAVE`,
    source: 'open',
    genre: item.genre?.trim() || item.mood?.trim() || 'Independent',
    releaseYear,
    isOfflineAvailable: true,
    color: GENRE_COLORS[idx % GENRE_COLORS.length],
    license: 'Free Download • Artist-Authorized Release',
  }
}

async function fetchAudiusOpenTracks(query: string, genre: string, limit: number): Promise<NormalizedOpenTrack[]> {
  const endpoint = query
    ? `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=RAIWAVE&limit=40`
    : `https://api.audius.co/v1/tracks/trending?app_name=RAIWAVE&limit=100${genre ? `&genre=${encodeURIComponent(genre)}` : ''}`

  const res = await fetch(endpoint, {
    headers: {
      'User-Agent': 'RAIWAVE/2.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(9000),
  })
  if (!res.ok) return []

  const json = (await res.json()) as { data?: AudiusTrack[] }
  const items = Array.isArray(json.data) ? json.data : []

  const normalized: NormalizedOpenTrack[] = []
  const seen = new Set<string>()
  for (let i = 0; i < items.length; i++) {
    const t = normalizeAudiusTrack(items[i], i)
    if (!t || seen.has(t.id)) continue
    seen.add(t.id)
    normalized.push(t)
    if (normalized.length >= limit) break
  }
  return normalized
}

export default async function handler(
  req: { method?: string; query: Record<string, string | string[] | undefined> },
  res: {
    status: (code: number) => any
    setHeader: (key: string, val: string) => any
    json: (data: any) => any
  }
) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')

  const rawQ = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q
  const rawGenre = Array.isArray(req.query.genre) ? req.query.genre[0] : req.query.genre
  const rawLimit = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit

  const q = (rawQ || '').trim()
  const genre = (rawGenre || '').trim()
  const limit = Math.max(4, Math.min(24, Number(rawLimit) || 14))

  try {
    let tracks = await fetchAudiusOpenTracks(q, genre, limit)

    // Supplement search results with open trending tracks when a niche query returns few downloadable matches
    if (q && tracks.length < 4) {
      const extra = await fetchAudiusOpenTracks('', '', limit - tracks.length)
      const seen = new Set(tracks.map((t) => t.id))
      for (const item of extra) {
        if (!seen.has(item.id)) {
          tracks.push(item)
          seen.add(item.id)
        }
      }
    }

    return res.status(200).json({ tracks, total: tracks.length })
  } catch (err) {
    return res.status(200).json({
      tracks: [],
      total: 0,
      error: err instanceof Error ? err.message : 'Unable to fetch open tracks',
    })
  }
}
