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
  matchedTitle?: string
  matchedArtist?: string
  matchedAlbum?: string
}

export interface LyricsSearchCandidate {
  id: number
  title: string
  artist: string
  album: string
  duration: number
  isSynced: boolean
  result: LyricsFetchResult
}

export interface LyricsLookupOptions {
  trackId?: string
  title: string
  artist: string
  album?: string
  durationSec?: number
  forceRefresh?: boolean
}

const LYRICS_CACHE_KEY = 'raiwave_lyrics_cache_v2'
const LYRICS_MANUAL_KEY = 'raiwave_lyrics_manual_v1'
const MAX_CACHED_LYRICS = 60

const lyricsMemCache = new Map<string, LyricsFetchResult>()

const VERSION_TAGS = ['remix', 'acoustic', 'live', 'unplugged', 'cover', 'instrumental', 'slowed', 'reverb', 'lofi']

function extractVersionTags(raw: string): Set<string> {
  const lower = raw.toLowerCase()
  const found = new Set<string>()
  for (const tag of VERSION_TAGS) {
    if (new RegExp(`\\b${tag}\\b`, 'i').test(lower)) {
      found.add(tag)
    }
  }
  return found
}

function cleanMetadataText(raw: string): string {
  return raw
    .replace(/\([^)]*(official|video|audio|lyric|visualizer|hd|4k|mv|remaster)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(official|video|audio|lyric|visualizer|hd|4k|mv|remaster)[^\]]*\]/gi, ' ')
    .replace(/\b(feat\.|ft\.)\s+[^-|(]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenizeUnicode(s: string): string[] {
  return cleanMetadataText(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 || /[\u0980-\u09FF]/.test(w))
}

function tokenOverlapRatio(aTokens: string[], bTokens: string[]): number {
  if (aTokens.length === 0 || bTokens.length === 0) return 0
  const bSet = new Set(bTokens)
  let hits = 0
  for (const t of aTokens) {
    if (bSet.has(t)) hits++
  }
  return hits / Math.max(aTokens.length, 1)
}

function parseArtistAndTitle(rawTitle: string, rawArtist: string): { title: string; artist: string } {
  const genericArtists = new Set([
    'official music stream',
    'youtube stream',
    'unknown artist',
    'various artists',
    'official video',
    'audio',
  ])
  let title = cleanMetadataText(rawTitle)
  let artist = cleanMetadataText(rawArtist)

  // Split "Artist - Title" embedded in YouTube stream titles
  if (title.includes(' - ')) {
    const parts = title.split(' - ')
    const left = parts[0].trim()
    const right = parts.slice(1).join(' - ').trim()
    if (genericArtists.has(artist.toLowerCase()) || !artist) {
      artist = left
      title = right
    } else if (left.toLowerCase().includes(artist.toLowerCase()) || artist.toLowerCase().includes(left.toLowerCase())) {
      title = right
    }
  }
  return { title, artist }
}

/**
 * Parses LRC format synced lyrics string into sorted LyricLine entries.
 */
export function parseLrc(lrcText: string): LyricLine[] {
  const lines = lrcText.split('\n')
  const result: LyricLine[] = []
  const timeRegex = /\[(\d{1,3}):(\d{2})\.?(\d{2,3})?\]/g

  for (const rawLine of lines) {
    const matches = Array.from(rawLine.matchAll(timeRegex))
    if (matches.length === 0) continue
    const text = rawLine.replace(/\[(\d{1,3}):(\d{2})\.?(\d{2,3})?\]/g, '').trim()
    if (!text) continue

    for (const m of matches) {
      const minutes = parseInt(m[1], 10)
      const seconds = parseInt(m[2], 10)
      const milliseconds = m[3] ? parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) : 0
      result.push({
        time: minutes * 60 + seconds + milliseconds / 1000,
        text,
      })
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

function toResult(item: LrcLibResponse): LyricsFetchResult | null {
  const meta = {
    matchedTitle: item.trackName || item.name || undefined,
    matchedArtist: item.artistName || undefined,
    matchedAlbum: item.albumName || undefined,
  }
  if (item.syncedLyrics) {
    const parsed = parseLrc(item.syncedLyrics)
    if (parsed.length > 0) {
      return {
        lines: parsed,
        isSynced: true,
        plainText: item.plainLyrics?.trim() || null,
        source: 'lrclib-synced',
        ...meta,
      }
    }
  }
  if (item.plainLyrics && item.plainLyrics.trim()) {
    return {
      lines: parsePlainLyrics(item.plainLyrics),
      isSynced: false,
      plainText: item.plainLyrics.trim(),
      source: 'lrclib-plain',
      ...meta,
    }
  }
  return null
}

function scoreLrcCandidate(
  item: LrcLibResponse,
  targetTitle: string,
  targetArtist: string,
  targetAlbum: string,
  targetDurationSec: number
): number {
  const itemTitle = item.trackName || item.name || ''
  const itemArtist = item.artistName || ''
  const itemAlbum = item.albumName || ''
  if (!itemTitle || (!item.syncedLyrics && !item.plainLyrics)) return -1

  const tTokens = tokenizeUnicode(targetTitle)
  const cTokens = tokenizeUnicode(itemTitle)
  const titleSim = Math.max(tokenOverlapRatio(tTokens, cTokens), tokenOverlapRatio(cTokens, tTokens))
  if (titleSim < 0.45) return -1

  const aTokens = tokenizeUnicode(targetArtist)
  const caTokens = tokenizeUnicode(itemArtist)
  const artistSim =
    aTokens.length > 0 ? Math.max(tokenOverlapRatio(aTokens, caTokens), tokenOverlapRatio(caTokens, aTokens)) : 0.4
  if (aTokens.length > 0 && artistSim < 0.35) return -1

  let score = titleSim * 50 + artistSim * 35

  // Album match bonus
  if (targetAlbum && itemAlbum) {
    const albTokens = tokenizeUnicode(targetAlbum)
    const cAlbTokens = tokenizeUnicode(itemAlbum)
    if (tokenOverlapRatio(albTokens, cAlbTokens) >= 0.5) {
      score += 12
    }
  }

  // Duration closeness check (strong defense against remixes / unrelated versions)
  if (targetDurationSec > 30 && item.duration && item.duration > 20) {
    const diff = Math.abs(item.duration - targetDurationSec)
    if (diff <= 6) score += 15
    else if (diff <= 14) score += 6
    else if (diff > 30) score -= 28
  }

  // Distinguish Original vs Remix / Acoustic / Live / Cover / Slowed strictly
  const wantedTags = extractVersionTags(`${targetTitle} ${targetAlbum}`)
  const candTags = extractVersionTags(`${itemTitle} ${itemAlbum}`)
  for (const tag of VERSION_TAGS) {
    if (wantedTags.has(tag) !== candTags.has(tag)) {
      return -1
    }
    if (wantedTags.has(tag) && candTags.has(tag)) {
      score += 14
    }
  }

  // Prefer synced lyrics when relevance is strong
  if (item.syncedLyrics) score += 8

  return score
}

function readPersistentLyrics(key: string): LyricsFetchResult | null {
  try {
    const raw = localStorage.getItem(LYRICS_CACHE_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, LyricsFetchResult>
    const hit = map?.[key]
    if (hit && hit.source !== 'none' && (hit.lines?.length > 0 || hit.plainText)) {
      return hit
    }
  } catch {}
  return null
}

function writePersistentLyrics(key: string, value: LyricsFetchResult) {
  if (value.source === 'none') return
  try {
    const raw = localStorage.getItem(LYRICS_CACHE_KEY)
    const map: Record<string, LyricsFetchResult> = raw ? JSON.parse(raw) : {}
    map[key] = value
    const keys = Object.keys(map)
    if (keys.length > MAX_CACHED_LYRICS) {
      for (const oldKey of keys.slice(0, keys.length - MAX_CACHED_LYRICS)) {
        delete map[oldKey]
      }
    }
    localStorage.setItem(LYRICS_CACHE_KEY, JSON.stringify(map))
  } catch {}
}

export function getManualLyricsOverride(trackId?: string): LyricsFetchResult | null {
  if (!trackId) return null
  try {
    const raw = localStorage.getItem(LYRICS_MANUAL_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, LyricsFetchResult>
    return map?.[trackId] || null
  } catch {
    return null
  }
}

export function saveManualLyricsOverride(trackId: string, result: LyricsFetchResult) {
  if (!trackId) return
  try {
    const raw = localStorage.getItem(LYRICS_MANUAL_KEY)
    const map: Record<string, LyricsFetchResult> = raw ? JSON.parse(raw) : {}
    map[trackId] = result
    localStorage.setItem(LYRICS_MANUAL_KEY, JSON.stringify(map))
  } catch {}
}

export function clearLyricsCacheForTrack(title: string, artist: string, trackId?: string) {
  const parsed = parseArtistAndTitle(title, artist)
  const key = `${parsed.artist.toLowerCase()}:::${parsed.title.toLowerCase()}`
  lyricsMemCache.delete(key)
  try {
    const raw = localStorage.getItem(LYRICS_CACHE_KEY)
    if (raw) {
      const map = JSON.parse(raw) as Record<string, LyricsFetchResult>
      delete map[key]
      localStorage.setItem(LYRICS_CACHE_KEY, JSON.stringify(map))
    }
    if (trackId) {
      const rawManual = localStorage.getItem(LYRICS_MANUAL_KEY)
      if (rawManual) {
        const manMap = JSON.parse(rawManual) as Record<string, LyricsFetchResult>
        delete manMap[trackId]
        localStorage.setItem(LYRICS_MANUAL_KEY, JSON.stringify(manMap))
      }
    }
  } catch {}
}

/**
 * Manual search on LRCLIB for user-verified lyrics matching / correction.
 */
export async function searchLyricsCandidates(query: string): Promise<LyricsSearchCandidate[]> {
  const clean = query.trim()
  if (!clean) return []
  try {
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(clean)}`, {
      signal: AbortSignal.timeout(5500),
    })
    if (!res.ok) return []
    const items = (await res.json()) as LrcLibResponse[]
    if (!Array.isArray(items)) return []

    const out: LyricsSearchCandidate[] = []
    for (const item of items) {
      const converted = toResult(item)
      if (!converted) continue
      out.push({
        id: item.id || out.length + 1,
        title: item.trackName || item.name || 'Untitled',
        artist: item.artistName || 'Unknown Artist',
        album: item.albumName || '',
        duration: Math.round(item.duration || 0),
        isSynced: converted.isSynced,
        result: converted,
      })
      if (out.length >= 12) break
    }
    return out
  } catch {
    return []
  }
}

/**
 * Fetches verified synchronized or plain lyrics using track/title/artist/album/duration/version matching.
 * Never fabricates lyrics or masks mismatches.
 */
export async function fetchLiveLyrics(
  titleOrOptions: string | LyricsLookupOptions,
  artistArg?: string,
  durationArg = 200
): Promise<LyricsFetchResult> {
  const opts: LyricsLookupOptions =
    typeof titleOrOptions === 'string'
      ? { title: titleOrOptions, artist: artistArg || '', durationSec: durationArg }
      : titleOrOptions

  if (!opts.forceRefresh) {
    const manual = getManualLyricsOverride(opts.trackId)
    if (manual) return manual
  } else {
    clearLyricsCacheForTrack(opts.title, opts.artist, opts.trackId)
  }

  const parsed = parseArtistAndTitle(opts.title, opts.artist)
  const cleanTitle = parsed.title.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim() || parsed.title
  const cleanArtist = parsed.artist.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim() || parsed.artist
  const cleanAlbum = cleanMetadataText(opts.album || '')
  const durationSec = Math.round(opts.durationSec || 200)
  const cacheKey = `${cleanArtist.toLowerCase()}:::${cleanTitle.toLowerCase()}`

  if (!opts.forceRefresh) {
    if (lyricsMemCache.has(cacheKey)) {
      return lyricsMemCache.get(cacheKey)!
    }
    const stored = readPersistentLyrics(cacheKey)
    if (stored) {
      lyricsMemCache.set(cacheKey, stored)
      return stored
    }
  }

  const wantedTags = extractVersionTags(`${opts.title} ${opts.album || ''}`)

  try {
    // 1. Direct LRCLIB /api/get only when no conflicting version qualifier might skew duration/album
    const params = new URLSearchParams({
      artist_name: cleanArtist,
      track_name: cleanTitle,
      duration: String(durationSec),
    })
    if (cleanAlbum && cleanAlbum.toLowerCase() !== 'single' && cleanAlbum.toLowerCase() !== 'universal catalog') {
      params.set('album_name', cleanAlbum)
    }
    const getRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      signal: AbortSignal.timeout(4500),
    })
    if (getRes.ok) {
      const data: LrcLibResponse = await getRes.json()
      const converted = toResult(data)
      if (converted) {
        const directTags = extractVersionTags(`${data.trackName || data.name || ''} ${data.albumName || ''}`)
        const versionConflict = VERSION_TAGS.some((t) => wantedTags.has(t) !== directTags.has(t))
        if (!versionConflict) {
          lyricsMemCache.set(cacheKey, converted)
          writePersistentLyrics(cacheKey, converted)
          return converted
        }
      }
    }

    // 2. Scored LRCLIB search matching title, artist, album, duration, and version qualifiers (Latin & Bengali)
    const searchQuery = cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle
    const searchRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`, {
      signal: AbortSignal.timeout(5000),
    })
    if (searchRes.ok) {
      const items = (await searchRes.json()) as LrcLibResponse[]
      if (Array.isArray(items) && items.length > 0) {
        const ranked = items
          .map((item) => ({
            item,
            score: scoreLrcCandidate(item, parsed.title, parsed.artist, cleanAlbum, durationSec),
          }))
          .filter((x) => x.score >= 52)
          .sort((a, b) => b.score - a.score)

        for (const candidate of ranked) {
          const converted = toResult(candidate.item)
          if (converted) {
            lyricsMemCache.set(cacheKey, converted)
            writePersistentLyrics(cacheKey, converted)
            return converted
          }
        }
      }
    }
  } catch (err) {
    console.warn('Live lyrics fetch error:', err)
    return { lines: [], isSynced: false, plainText: null, source: 'none' }
  }

  const emptyResult: LyricsFetchResult = {
    lines: [],
    isSynced: false,
    plainText: null,
    source: 'none',
  }
  return emptyResult
}
