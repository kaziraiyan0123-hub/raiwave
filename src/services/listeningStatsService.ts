import type { Track } from '../types'

const LISTENING_STATS_KEY = 'raiwave_listening_stats_v1'
export const LISTENING_STATS_EVENT = 'raiwave:listening-stats-updated'

export interface ListeningSessionEntry {
  trackId: string
  title: string
  artist: string
  genre?: string
  coverUrl?: string
  startedAt: number
  seconds: number
}

export interface TrackListeningEntry {
  trackId: string
  title: string
  artist: string
  coverUrl?: string
  album?: string
  seconds: number
  plays: number
}

export interface ListeningStatsStore {
  totalSecondsListened: number
  totalPlaysStarted: number
  dailySeconds: Record<string, number> // YYYY-MM-DD -> seconds
  artistSeconds: Record<string, { name: string; seconds: number; plays: number }>
  trackSeconds: Record<string, TrackListeningEntry>
  genreSeconds: Record<string, number>
  hourBuckets: Record<string, number> // "0".."23" -> seconds
  recentSessions: ListeningSessionEntry[]
}

export interface MusicPersonalityInsight {
  archetype: string
  headline: string
  description: string
  peakTimeLabel: string
  topArtistName: string | null
  topGenreName: string | null
  hasEnoughData: boolean
}

const DEFAULT_STORE: ListeningStatsStore = {
  totalSecondsListened: 0,
  totalPlaysStarted: 0,
  dailySeconds: {},
  artistSeconds: {},
  trackSeconds: {},
  genreSeconds: {},
  hourBuckets: {},
  recentSessions: [],
}

function getDateKey(ts = Date.now()): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function readStore(): ListeningStatsStore {
  try {
    const raw = localStorage.getItem(LISTENING_STATS_KEY)
    if (!raw) {
      return {
        ...DEFAULT_STORE,
        dailySeconds: {},
        artistSeconds: {},
        trackSeconds: {},
        genreSeconds: {},
        hourBuckets: {},
        recentSessions: [],
      }
    }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_STORE,
        dailySeconds: {},
        artistSeconds: {},
        trackSeconds: {},
        genreSeconds: {},
        hourBuckets: {},
        recentSessions: [],
      }
    }
    return {
      totalSecondsListened: Number(parsed.totalSecondsListened) || 0,
      totalPlaysStarted: Number(parsed.totalPlaysStarted) || 0,
      dailySeconds: parsed.dailySeconds && typeof parsed.dailySeconds === 'object' ? parsed.dailySeconds : {},
      artistSeconds: parsed.artistSeconds && typeof parsed.artistSeconds === 'object' ? parsed.artistSeconds : {},
      trackSeconds: parsed.trackSeconds && typeof parsed.trackSeconds === 'object' ? parsed.trackSeconds : {},
      genreSeconds: parsed.genreSeconds && typeof parsed.genreSeconds === 'object' ? parsed.genreSeconds : {},
      hourBuckets: parsed.hourBuckets && typeof parsed.hourBuckets === 'object' ? parsed.hourBuckets : {},
      recentSessions: Array.isArray(parsed.recentSessions) ? parsed.recentSessions : [],
    }
  } catch {
    return {
      ...DEFAULT_STORE,
      dailySeconds: {},
      artistSeconds: {},
      trackSeconds: {},
      genreSeconds: {},
      hourBuckets: {},
      recentSessions: [],
    }
  }
}

function writeStore(store: ListeningStatsStore) {
  try {
    // Prune daily entries older than 90 days to keep storage bounded
    const keys = Object.keys(store.dailySeconds).sort()
    if (keys.length > 90) {
      for (const oldKey of keys.slice(0, keys.length - 90)) {
        delete store.dailySeconds[oldKey]
      }
    }
    store.recentSessions = store.recentSessions.slice(0, 60)
    localStorage.setItem(LISTENING_STATS_KEY, JSON.stringify(store))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LISTENING_STATS_EVENT, { detail: store }))
    }
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeArtistKey(artist: string): string {
  return (artist || 'Unknown Artist').split(',')[0].split('&')[0].trim().toLowerCase()
}

export const listeningStatsService = {
  getStats(): ListeningStatsStore {
    return readStore()
  },

  recordPlayStart(track: Track) {
    if (!track || !track.id || !track.title) return
    const store = readStore()
    store.totalPlaysStarted += 1
    const artistDisplay = (track.artist || 'Unknown Artist').split(',')[0].trim() || 'Unknown Artist'
    const aKey = normalizeArtistKey(artistDisplay)
    const prevArtist = store.artistSeconds[aKey] || { name: artistDisplay, seconds: 0, plays: 0 }
    store.artistSeconds[aKey] = {
      name: artistDisplay,
      seconds: prevArtist.seconds,
      plays: prevArtist.plays + 1,
    }

    const prevTrack = store.trackSeconds[track.id] || {
      trackId: track.id,
      title: track.title,
      artist: track.artist || 'Unknown Artist',
      coverUrl: track.coverUrl,
      album: track.album,
      seconds: 0,
      plays: 0,
    }
    store.trackSeconds[track.id] = {
      ...prevTrack,
      title: track.title,
      artist: track.artist || prevTrack.artist,
      coverUrl: track.coverUrl || prevTrack.coverUrl,
      album: track.album || prevTrack.album,
      plays: prevTrack.plays + 1,
    }

    const now = Date.now()
    const topRecent = store.recentSessions[0]
    if (!topRecent || topRecent.trackId !== track.id || now - topRecent.startedAt > 120_000) {
      store.recentSessions.unshift({
        trackId: track.id,
        title: track.title,
        artist: track.artist || 'Unknown Artist',
        genre: track.genre,
        coverUrl: track.coverUrl,
        startedAt: now,
        seconds: 0,
      })
    }
    writeStore(store)
  },

  recordListeningSeconds(track: Track | null, deltaSeconds: number) {
    if (!track || !track.id || deltaSeconds <= 0 || deltaSeconds > 30) return
    const store = readStore()
    const safeDelta = Math.round(deltaSeconds * 10) / 10
    const now = Date.now()
    const dateKey = getDateKey(now)
    const hourKey = String(new Date(now).getHours())

    store.totalSecondsListened = Math.round((store.totalSecondsListened + safeDelta) * 10) / 10
    store.dailySeconds[dateKey] = Math.round(((store.dailySeconds[dateKey] || 0) + safeDelta) * 10) / 10
    store.hourBuckets[hourKey] = Math.round(((store.hourBuckets[hourKey] || 0) + safeDelta) * 10) / 10

    const artistDisplay = (track.artist || 'Unknown Artist').split(',')[0].trim() || 'Unknown Artist'
    const aKey = normalizeArtistKey(artistDisplay)
    const prevArtist = store.artistSeconds[aKey] || { name: artistDisplay, seconds: 0, plays: 0 }
    store.artistSeconds[aKey] = {
      name: prevArtist.name || artistDisplay,
      seconds: Math.round((prevArtist.seconds + safeDelta) * 10) / 10,
      plays: prevArtist.plays,
    }

    const prevTrack = store.trackSeconds[track.id] || {
      trackId: track.id,
      title: track.title,
      artist: track.artist || 'Unknown Artist',
      coverUrl: track.coverUrl,
      album: track.album,
      seconds: 0,
      plays: 0,
    }
    store.trackSeconds[track.id] = {
      ...prevTrack,
      title: track.title || prevTrack.title,
      artist: track.artist || prevTrack.artist,
      coverUrl: track.coverUrl || prevTrack.coverUrl,
      album: track.album || prevTrack.album,
      seconds: Math.round((prevTrack.seconds + safeDelta) * 10) / 10,
    }

    if (track.genre && track.genre.trim()) {
      const gKey = track.genre.trim()
      store.genreSeconds[gKey] = Math.round(((store.genreSeconds[gKey] || 0) + safeDelta) * 10) / 10
    }

    const latest = store.recentSessions[0]
    if (latest && latest.trackId === track.id) {
      latest.seconds = Math.round((latest.seconds + safeDelta) * 10) / 10
    }

    writeStore(store)
  },

  getTopArtists(limit = 5): Array<{ name: string; seconds: number; plays: number }> {
    const store = readStore()
    return Object.values(store.artistSeconds)
      .sort((a, b) => b.seconds - a.seconds || b.plays - a.plays)
      .slice(0, limit)
  },

  getTopTracks(limit = 5): TrackListeningEntry[] {
    const store = readStore()
    return Object.values(store.trackSeconds)
      .filter((t) => t && t.trackId && t.title && (t.plays > 0 || t.seconds > 0))
      .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
      .slice(0, limit)
  },

  getTopGenres(limit = 5): Array<{ genre: string; seconds: number; sharePct: number }> {
    const store = readStore()
    const entries = Object.entries(store.genreSeconds).sort((a, b) => b[1] - a[1])
    const total = entries.reduce((sum, [, sec]) => sum + sec, 0) || 1
    return entries.slice(0, limit).map(([genre, seconds]) => ({
      genre,
      seconds,
      sharePct: Math.round((seconds / total) * 100),
    }))
  },

  getLast7DaysActivity(): Array<{ dateKey: string; label: string; minutes: number }> {
    const store = readStore()
    const days: Array<{ dateKey: string; label: string; minutes: number }> = []
    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    for (let offset = 6; offset >= 0; offset--) {
      const dt = new Date(Date.now() - offset * 86_400_000)
      const key = getDateKey(dt.getTime())
      days.push({
        dateKey: key,
        label: weekday[dt.getDay()],
        minutes: Math.round(((store.dailySeconds[key] || 0) / 60) * 10) / 10,
      })
    }
    return days
  },

  getMusicPersonality(): MusicPersonalityInsight {
    const store = readStore()
    const topArtists = this.getTopArtists(5)
    const topGenres = this.getTopGenres(3)
    const topArtistName = topArtists[0]?.name || null
    const topGenreName = topGenres[0]?.genre || null

    if (store.totalSecondsListened < 60 && store.totalPlaysStarted < 2) {
      return {
        archetype: 'Blank Canvas Listener',
        headline: 'Your Sound Journey starts with your first play',
        description: 'Play, like, and explore songs to unlock your genuine Music Personality profile built purely from your listening history.',
        peakTimeLabel: 'Not recorded yet',
        topArtistName,
        topGenreName,
        hasEnoughData: false,
      }
    }

    // Determine peak listening window from genuine hourBuckets
    let peakHour = new Date().getHours()
    let peakVal = -1
    for (const [h, sec] of Object.entries(store.hourBuckets)) {
      if (sec > peakVal) {
        peakVal = sec
        peakHour = Number(h)
      }
    }

    let peakTimeLabel = 'Evening Listener'
    let timeArchetype = 'Midnight Voyager'
    if (peakHour >= 5 && peakHour < 12) {
      peakTimeLabel = 'Morning Sessions'
      timeArchetype = 'Sunrise Curator'
    } else if (peakHour >= 12 && peakHour < 17) {
      peakTimeLabel = 'Afternoon Focus'
      timeArchetype = 'Daylight Explorer'
    } else if (peakHour >= 17 && peakHour < 22) {
      peakTimeLabel = 'Evening Sessions'
      timeArchetype = 'Golden Hour Listener'
    } else {
      peakTimeLabel = 'Late Night Sessions'
      timeArchetype = 'Nocturnal Audiophile'
    }

    const distinctArtists = Object.keys(store.artistSeconds).length
    const topArtistShare =
      topArtists[0] && store.totalSecondsListened > 0
        ? topArtists[0].seconds / store.totalSecondsListened
        : 0

    let archetype = timeArchetype
    let headline = `${timeArchetype} with a taste for ${topGenreName || 'diverse music'}`
    if (distinctArtists >= 8 && topArtistShare < 0.25) {
      archetype = `Sonic Explorer • ${timeArchetype}`
      headline = 'Curious listener spanning multiple artists and moods'
    } else if (topArtistShare >= 0.45 && topArtistName) {
      archetype = `Devoted Fan • ${timeArchetype}`
      headline = `Deep listener gravitating toward ${topArtistName}`
    }

    const totalMins = Math.max(1, Math.round(store.totalSecondsListened / 60))
    const description = `Grounded in ${totalMins} min of verified listening across ${distinctArtists} ${distinctArtists === 1 ? 'artist' : 'artists'}${topGenreName ? `, led by ${topGenreName}` : ''}. Peak rhythm during ${peakTimeLabel.toLowerCase()}.`

    return {
      archetype,
      headline,
      description,
      peakTimeLabel,
      topArtistName,
      topGenreName,
      hasEnoughData: true,
    }
  },
}
