import type { LyricLine } from '../types'

interface LrcLibResponse {
  id?: number
  name?: string
  trackName?: string
  artistName?: string
  albumName?: string
  duration?: number
  instrumental?: boolean
  plainLyrics?: string
  syncedLyrics?: string
}

export interface LyricsFetchResult {
  lines: LyricLine[]
  isSynced: boolean
  plainText: string | null
  source: 'lrclib-synced' | 'lrclib-plain' | 'none'
}

// In-memory cache for fast repeat lookups
const lyricsCache = new Map<string, LyricsFetchResult>()

function normLyricMeta(s: string): string {
  return s
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]|feat\..*|ft\..*|official.*|audio.*|video.*/gi, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Parses LRC format synced lyrics string into LyricLine array
 * e.g. [00:12.34] Hello world
 */
export function parseLrc(lrcText: string): LyricLine[] {
  const lines = lrcText.split('\n')
  const result: LyricLine[] = []

  const timeRegex = /\[(\d{2}):(\d{2})\.?(\d{2,3})?\]/

  for (const rawLine of lines) {
    const match = rawLine.match(timeRegex)
    if (match) {
      const minutes = parseInt(match[1], 10)
      const seconds = parseInt(match[2], 10)
      const milliseconds = match[3] ? parseInt(match[3].padEnd(3, '0').slice(0, 3), 10) : 0
      const timeInSeconds = minutes * 60 + seconds + milliseconds / 1000

      const text = rawLine.replace(timeRegex, '').trim()
      if (text) {
        result.push({
          time: timeInSeconds,
          text,
        })
      }
    }
  }

  return result.sort((a, b) => a.time - b.time)
}

function parsePlainLyrics(plainText: string): LyricLine[] {
  return plainText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text) => ({ time: -1, text }))
}

/**
 * Fetches genuine synchronized or plain lyrics from LRCLIB API.
 * Never fabricates placeholder lyrics or artificial timestamps.
 */
export async function fetchLiveLyrics(
  title: string,
  artist: string,
  durationSec: number = 200
): Promise<LyricsFetchResult> {
  const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]|feat\..*|ft\..*|official.*|audio.*|video.*/gi, '').trim()
  const cleanArtist = artist.replace(/\([^)]*\)|\[[^\]]*\]/gi, '').trim()
  const cacheKey = `${cleanArtist.toLowerCase()}:::${cleanTitle.toLowerCase()}`

  if (lyricsCache.has(cacheKey)) {
    return lyricsCache.get(cacheKey)!
  }

  try {
    // 1. Try exact match from LRCLIB
    const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(cleanTitle)}&duration=${Math.round(durationSec)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) })

    if (res.ok) {
      const data: LrcLibResponse = await res.json()
      if (data.syncedLyrics) {
        const parsed = parseLrc(data.syncedLyrics)
        if (parsed.length > 0) {
          const out: LyricsFetchResult = {
            lines: parsed,
            isSynced: true,
            plainText: data.plainLyrics?.trim() || null,
            source: 'lrclib-synced',
          }
          lyricsCache.set(cacheKey, out)
          return out
        }
      }
      if (data.plainLyrics && data.plainLyrics.trim()) {
        const out: LyricsFetchResult = {
          lines: parsePlainLyrics(data.plainLyrics),
          isSynced: false,
          plainText: data.plainLyrics.trim(),
          source: 'lrclib-plain',
        }
        lyricsCache.set(cacheKey, out)
        return out
      }
    }

    // 2. Try strict search match on LRCLIB (verify artist and title genuinely match)
    const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`
    const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(4000) })

    if (searchRes.ok) {
      const items: LrcLibResponse[] = await searchRes.json()
      if (Array.isArray(items) && items.length > 0) {
        const targetTitle = normLyricMeta(cleanTitle || title)
        const targetArtist = normLyricMeta(cleanArtist || artist)
        const verifiedMatches = items.filter((item) => {
          const tNorm = normLyricMeta(item.trackName || item.name || '')
          const aNorm = normLyricMeta(item.artistName || '')
          const titleOk =
            targetTitle.length >= 2 && (tNorm.includes(targetTitle) || targetTitle.includes(tNorm))
          const artistOk =
            targetArtist.length < 2 || aNorm.includes(targetArtist) || targetArtist.includes(aNorm)
          return titleOk && artistOk
        })

        const withSynced = verifiedMatches.find((item) => item.syncedLyrics)
        if (withSynced?.syncedLyrics) {
          const parsed = parseLrc(withSynced.syncedLyrics)
          if (parsed.length > 0) {
            const out: LyricsFetchResult = {
              lines: parsed,
              isSynced: true,
              plainText: withSynced.plainLyrics?.trim() || null,
              source: 'lrclib-synced',
            }
            lyricsCache.set(cacheKey, out)
            return out
          }
        }

        const withPlain = verifiedMatches.find((item) => item.plainLyrics && item.plainLyrics.trim())
        if (withPlain?.plainLyrics) {
          const out: LyricsFetchResult = {
            lines: parsePlainLyrics(withPlain.plainLyrics),
            isSynced: false,
            plainText: withPlain.plainLyrics.trim(),
            source: 'lrclib-plain',
          }
          lyricsCache.set(cacheKey, out)
          return out
        }
      }
    }
  } catch (err) {
    console.warn('Live lyrics fetch note:', err)
  }

  // 3. Honest unavailable state — never fabricate lyrics
  const emptyResult: LyricsFetchResult = {
    lines: [],
    isSynced: false,
    plainText: null,
    source: 'none',
  }
  lyricsCache.set(cacheKey, emptyResult)
  return emptyResult
}
