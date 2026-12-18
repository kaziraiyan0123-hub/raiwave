// Vercel Serverless Function: /api/yt-resolve
// Precision YouTube Music & Video Resolver (Strict Title + Artist + Version + Duration Matching)

const cache = new Map<string, string>()

interface Candidate {
  videoId: string
  title: string
  subtitle: string
  durationSec: number
  isOfficialSong: boolean
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'feat',
  'ft',
  'from',
  'official',
  'video',
  'audio',
  'song',
  'music',
  'lyric',
  'lyrics',
  'single',
  'version',
])

const VERSION_TAGS = ['remix', 'cover', 'lofi', 'lo-fi', 'slowed', 'reverb', 'acoustic', 'live', 'unplugged', 'instrumental']

function extractKeywords(str: string): string[] {
  return str
    .toLowerCase()
    .replace(/\([^)]*(official|video|audio|lyric|visualizer|hd|4k|mv|remaster)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(official|video|audio|lyric|visualizer|hd|4k|mv|remaster)[^\]]*\]/gi, ' ')
    .split(/[\s|•\-_,/()[\]:]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}\p{M}]/gu, ''))
    .filter((w) => (w.length >= 2 || /[\u0980-\u09FF]/.test(w)) && !STOP_WORDS.has(w))
}

function normalizeCompact(str: string): string {
  return str.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, '')
}

function parseDurationSec(subtitle: string): number {
  const m = subtitle.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/)
  if (!m) return 0
  if (m[3]) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
  return Number(m[1]) * 60 + Number(m[2])
}

async function resolveViaYouTubeMusic(query: string, excludeSet: Set<string>): Promise<Candidate[]> {
  try {
    const url = 'https://www.youtube.com/youtubei/v1/search?prettyPrint=false'
    const payload = {
      context: {
        client: {
          hl: 'en',
          gl: 'US',
          clientName: 'WEB_REMIX',
          clientVersion: '1.20240101.00.00',
        },
      },
      query,
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5500),
    })

    if (!res.ok) return []

    const data = await res.json()
    const candidates: Candidate[] = []
    const seenIds = new Set<string>()

    function searchNodes(node: any) {
      if (!node || typeof node !== 'object') return
      if (node.musicResponsiveListItemRenderer) {
        const item = node.musicResponsiveListItemRenderer
        const nav =
          item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
            ?.playNavigationEndpoint?.watchEndpoint || item.navigationEndpoint?.watchEndpoint
        const vid = nav?.videoId
        const flexCols = item.flexColumns || []
        const title =
          flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs
            ?.map((r: any) => r.text)
            .join('') || ''
        const subtitle =
          flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs
            ?.map((r: any) => r.text)
            .join('') || ''

        if (vid && typeof vid === 'string' && vid.length === 11 && !excludeSet.has(vid) && !seenIds.has(vid)) {
          seenIds.add(vid)
          candidates.push({
            videoId: vid,
            title,
            subtitle,
            durationSec: parseDurationSec(subtitle),
            isOfficialSong: subtitle.toLowerCase().includes('song •'),
          })
        }
      }
      for (const k of Object.keys(node)) {
        searchNodes(node[k])
      }
    }

    searchNodes(data)
    return candidates
  } catch (err) {
    console.warn('YouTube Music API error:', err)
    return []
  }
}

async function checkEmbeddable(videoId: string): Promise<boolean> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: AbortSignal.timeout(2500),
    })
    return res.status === 200
  } catch {
    return true
  }
}

interface ResolveParams {
  query: string
  title?: string
  artist?: string
  durationSec?: number
  excludeIds?: string[]
}

function splitArtistAndTitle(params: ResolveParams): { titleText: string; artistText: string } {
  if (params.title && params.title.trim()) {
    return {
      titleText: params.title.trim(),
      artistText: (params.artist || '').trim(),
    }
  }
  const q = params.query.trim()
  if (q.includes(' - ')) {
    const idx = q.indexOf(' - ')
    return {
      artistText: q.slice(0, idx).trim(),
      titleText: q.slice(idx + 3).trim(),
    }
  }
  return { titleText: q, artistText: (params.artist || '').trim() }
}

function scoreCandidates(
  candidates: Candidate[],
  titleText: string,
  artistText: string,
  targetDurationSec: number
): Array<Candidate & { score: number }> {
  const titleKeywords = extractKeywords(titleText)
  const artistKeywords = extractKeywords(artistText)
  const targetNormCore = normalizeCompact(titleText.split(/[-–|:([]+/)[0] || titleText)
  const wantedTextLower = `${titleText} ${artistText}`.toLowerCase()

  const scored: Array<Candidate & { score: number }> = []

  for (const c of candidates) {
    const titleLower = c.title.toLowerCase()
    const subtitleLower = c.subtitle.toLowerCase()

    // Reject non-music junk
    if (
      titleLower.includes('news') ||
      titleLower.includes('পুরস্কার') ||
      titleLower.includes('দোয়া') ||
      titleLower.includes('ওয়াজ') ||
      titleLower.includes('talk show') ||
      titleLower.includes('interview') ||
      titleLower.includes('podcast') ||
      titleLower.includes('reaction')
    ) {
      continue
    }

    const candTitleWords = extractKeywords(c.title)
    const candSubWords = extractKeywords(c.subtitle)
    const candAllWords = [...candTitleWords, ...candSubWords]

    // CRITICAL WRONG-SONG PROTECTION:
    // Candidate title MUST match the requested song's OWN title words (artist words alone NEVER satisfy title matching).
    let titleMatches = 0
    for (const tw of titleKeywords) {
      if (candTitleWords.some((cw) => cw === tw || (tw.length >= 4 && cw.includes(tw)) || (cw.length >= 4 && tw.includes(cw)))) {
        titleMatches++
      }
    }
    if (titleKeywords.length > 0 && titleMatches === 0) {
      // Allow normalized full compact title match as fallback for non-spaced scripts
      const candNorm = normalizeCompact(c.title)
      if (!(targetNormCore.length >= 3 && candNorm.includes(targetNormCore))) {
        continue
      }
      titleMatches = 1
    }

    const titleCoverage = titleKeywords.length > 0 ? titleMatches / titleKeywords.length : 1
    if (titleKeywords.length >= 2 && titleCoverage < 0.5) {
      continue
    }

    let artistMatches = 0
    for (const aw of artistKeywords) {
      if (candAllWords.some((cw) => cw === aw || (aw.length >= 4 && cw.includes(aw)))) {
        artistMatches++
      }
    }

    let score = titleCoverage * 400 + titleMatches * 120
    if (artistKeywords.length > 0) {
      if (artistMatches > 0) {
        score += (artistMatches / artistKeywords.length) * 240
      } else {
        score -= 140
      }
    }

    if (c.isOfficialSong) score += 140
    if (subtitleLower.includes('video •')) score += 60
    if (titleLower.includes('official')) score += 80
    if (titleLower.includes('lyrics') || titleLower.includes('lyrical')) score += 45

    // Exact core title equality bonus
    const candCoreNorm = normalizeCompact(c.title.split(/[-–|:([]+/)[0] || c.title)
    if (targetNormCore.length > 0 && candCoreNorm === targetNormCore) {
      score += 320
    }

    // Extra divergent words in core title penalty
    const candCoreWords = extractKeywords(c.title.split(/[-–|:([]+/)[0] || c.title)
    const extraWords = candCoreWords.filter(
      (cw) => !titleKeywords.some((tw) => cw === tw || (tw.length >= 4 && cw.includes(tw)))
    )
    score -= extraWords.length * 65

    // Strict version-tag matching (do not play cover/remix/slowed unless requested)
    for (const tag of VERSION_TAGS) {
      const wanted = new RegExp(`\\b${tag}\\b`, 'i').test(wantedTextLower)
      const hasTag = new RegExp(`\\b${tag}\\b`, 'i').test(`${titleLower} ${subtitleLower}`)
      if (hasTag && !wanted) {
        score -= tag === 'cover' || tag === 'remix' ? 280 : 180
      } else if (hasTag && wanted) {
        score += 120
      }
    }

    // Duration closeness check (rejects shorts, loops, full albums when a 3-5 min song is selected)
    if (targetDurationSec > 45 && c.durationSec > 20) {
      const diff = Math.abs(c.durationSec - targetDurationSec)
      if (diff <= 15) score += 180
      else if (diff <= 35) score += 60
      else if (diff > 60) score -= 240
    }

    scored.push({ ...c, score })
  }

  return scored.sort((a, b) => b.score - a.score)
}

async function findExactSongVideoId(params: ResolveParams): Promise<string | null> {
  const excludeSet = new Set(params.excludeIds || [])
  const { titleText, artistText } = splitArtistAndTitle(params)
  const targetDuration = Number(params.durationSec) || 0

  const searchQuery =
    artistText && !/^(artist|various artists|official music stream|youtube stream)$/i.test(artistText)
      ? `${titleText} ${artistText}`
      : titleText

  const candidates = await resolveViaYouTubeMusic(searchQuery, excludeSet)
  const ranked = scoreCandidates(candidates, titleText, artistText, targetDuration)

  for (const item of ranked.slice(0, 6)) {
    if (item.score < 160) continue
    if (await checkEmbeddable(item.videoId)) {
      return item.videoId
    }
  }

  // Secondary query explicitly asking for official audio
  const audioCandidates = await resolveViaYouTubeMusic(`${searchQuery} official audio`, excludeSet)
  const audioRanked = scoreCandidates(audioCandidates, titleText, artistText, targetDuration)
  for (const item of audioRanked.slice(0, 5)) {
    if (item.score < 140) continue
    if (await checkEmbeddable(item.videoId)) {
      return item.videoId
    }
  }

  return null
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  const query = typeof req.query?.q === 'string' ? req.query.q.trim() : ''
  const title = typeof req.query?.title === 'string' ? req.query.title.trim() : ''
  const artist = typeof req.query?.artist === 'string' ? req.query.artist.trim() : ''
  const durationSec = req.query?.duration ? Number(req.query.duration) : 0
  const excludeParam = typeof req.query?.exclude === 'string' ? req.query.exclude : ''
  const excludeIds = excludeParam ? excludeParam.split(',').map((s: string) => s.trim()).filter(Boolean) : []

  if (!query && !title) {
    return res.status(400).json({ error: 'Missing query parameter q or title' })
  }

  const cacheKey = `${query.toLowerCase()}|${title.toLowerCase()}|${artist.toLowerCase()}|${excludeIds.slice().sort().join(',')}`
  if (cache.has(cacheKey)) {
    return res.status(200).json({ videoId: cache.get(cacheKey) })
  }

  try {
    const videoId = await findExactSongVideoId({
      query: query || `${artist} - ${title}`,
      title,
      artist,
      durationSec,
      excludeIds,
    })
    if (videoId) {
      cache.set(cacheKey, videoId)
    }
    return res.status(200).json({ videoId })
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Resolution failed' })
  }
}
