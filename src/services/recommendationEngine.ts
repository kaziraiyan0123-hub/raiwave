import type { Playlist, Track } from '../types'
import { SAMPLE_TRACKS } from '../data/musicData'
import { artistService, CURATED_ARTISTS } from './artistService'
import { searchGlobalMusic } from './musicSearch'

export type DiscoveryPreference = 'familiar' | 'balanced' | 'discover'

export interface TasteProfile {
  genreWeights: Record<string, number>
  artistWeights: Record<string, number>
  skipCounts: Record<string, number>
  playCounts: Record<string, number>
  completedPlays: Record<string, number>
  searchKeywords: string[]
  discoveryPreference: DiscoveryPreference
  lastUpdated: number
}

const TASTE_KEY = 'raiwave_taste_profile_v1'
const HYDRATED_POOL_KEY = 'raiwave_rec_pool_v1'
const HYDRATED_TTL_MS = 1000 * 60 * 30 // 30 minutes
export const TASTE_UPDATED_EVENT = 'raiwave-taste-updated'

function defaultTasteProfile(): TasteProfile {
  return {
    genreWeights: {},
    artistWeights: {},
    skipCounts: {},
    playCounts: {},
    completedPlays: {},
    searchKeywords: [],
    discoveryPreference: 'balanced',
    lastUpdated: Date.now(),
  }
}

export interface RecommendationSection {
  id: string
  title: string
  subtitle: string
  reasonBadge?: string
  tracks: Track[]
}

function normalizeTrackIdentity(t: Track): string {
  return `${(t.title || '').toLowerCase().trim()}|${(t.artist || '').toLowerCase().trim()}`
}

function deduplicateTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>()
  const out: Track[] = []
  for (const t of tracks) {
    if (!t || !t.id || !t.title) continue
    const key = normalizeTrackIdentity(t)
    if (!seen.has(t.id) && !seen.has(key)) {
      seen.add(t.id)
      seen.add(key)
      out.push(t)
    }
  }
  return out
}

function getPreferredMixOrder(): string[] {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return ['Acoustic', 'Lofi', 'Indie', 'Pop']
  if (hour >= 12 && hour < 18) return ['Pop', 'Rock', 'Indie', 'Bangla']
  return ['Lofi', 'Romantic', 'Bangla', 'Acoustic']
}

function isBengaliTrack(t: Track): boolean {
  const text = `${t.title} ${t.artist} ${t.genre} ${t.album || ''}`
  if (/[\u0980-\u09FF]/.test(text)) return true
  return /bangla|bengali|dhaka|kolkata|habib|arnob|tahsan|pritom|artcell|warfez|fossils|anupam|arijit/i.test(text)
}

class RecommendationEngine {
  private profile: TasteProfile

  constructor() {
    this.profile = this.loadProfile()
  }

  private loadProfile(): TasteProfile {
    try {
      const saved = localStorage.getItem(TASTE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<TasteProfile>
        return {
          ...defaultTasteProfile(),
          ...parsed,
          genreWeights: parsed.genreWeights || {},
          artistWeights: parsed.artistWeights || {},
          skipCounts: parsed.skipCounts || {},
          playCounts: parsed.playCounts || {},
          completedPlays: parsed.completedPlays || {},
          searchKeywords: parsed.searchKeywords || [],
        }
      }
    } catch {
      // Ignore parse failures
    }
    return defaultTasteProfile()
  }

  private saveProfile() {
    try {
      this.profile.lastUpdated = Date.now()
      localStorage.setItem(TASTE_KEY, JSON.stringify(this.profile))
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(TASTE_UPDATED_EVENT))
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public getProfile(): TasteProfile {
    return this.profile
  }

  public getDiscoveryPreference(): DiscoveryPreference {
    return this.profile.discoveryPreference
  }

  public setDiscoveryPreference(pref: DiscoveryPreference) {
    this.profile.discoveryPreference = pref
    this.saveProfile()
  }

  public getTopAffinityArtists(limit = 3): string[] {
    return Object.entries(this.profile.artistWeights)
      .filter(([, w]) => w >= 1.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([name]) => name)
  }

  public recordCompletePlay(track: Track) {
    if (!track) return
    const g = track.genre || 'Music'
    const a = track.artist || 'Artist'
    this.profile.genreWeights[g] = Math.min(25, (this.profile.genreWeights[g] || 0) + 1.5)
    this.profile.artistWeights[a] = Math.min(25, (this.profile.artistWeights[a] || 0) + 2)
    this.profile.completedPlays[track.id] = (this.profile.completedPlays[track.id] || 0) + 1
    delete this.profile.skipCounts[track.id]
    this.saveProfile()
  }

  public getCachedHydratedPool(): Track[] {
    try {
      const raw = localStorage.getItem(HYDRATED_POOL_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as { tracks?: Track[]; updatedAt?: number }
      if (!Array.isArray(parsed.tracks)) return []
      return parsed.tracks
    } catch {
      return []
    }
  }

  public async hydratePersonalizedPool(
    history: Track[],
    likedTracks: Track[],
    playlists: Playlist[] = [],
    followedArtists: string[] = []
  ): Promise<Track[]> {
    const seedArtists = Array.from(
      new Set(
        [
          ...this.getTopAffinityArtists(3),
          ...likedTracks.map((t) => t.artist),
          ...history.map((t) => t.artist),
          ...playlists.flatMap((p) => (p.tracks || []).map((t) => t.artist)),
          ...followedArtists,
        ]
          .map((a) => (a || '').trim())
          .filter((a) => a.length > 1 && a.toLowerCase() !== 'unknown artist')
      )
    ).slice(0, 3)

    const topGenres = Object.entries(this.profile.genreWeights)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([g]) => g)
      .filter((g) => g.toLowerCase() !== 'music' && g.toLowerCase() !== 'streaming')

    const signature = `${seedArtists.join('|')}::${topGenres.join('|')}`
    try {
      const raw = localStorage.getItem(HYDRATED_POOL_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { signature?: string; updatedAt?: number; tracks?: Track[] }
        if (
          parsed.signature === signature &&
          parsed.updatedAt &&
          Date.now() - parsed.updatedAt < HYDRATED_TTL_MS &&
          Array.isArray(parsed.tracks) &&
          parsed.tracks.length > 0
        ) {
          return parsed.tracks
        }
      }
    } catch {}

    if (seedArtists.length === 0 && topGenres.length === 0) {
      return this.getCachedHydratedPool()
    }

    const collected: Track[] = []
    try {
      const tasks: Promise<void>[] = []

      // Pull full discography & related artists for the top 2 user affinity artists
      for (const artistName of seedArtists.slice(0, 2)) {
        tasks.push(
          artistService
            .getArtistProfile(artistName)
            .then((profile) => {
              if (profile.topTracks?.length) {
                collected.push(...profile.topTracks.slice(0, 8))
              }
              if (profile.relatedArtists?.length) {
                // Grab a top search track for the first related artist for organic similarity discovery
                const rel = profile.relatedArtists[0]?.name
                if (rel) {
                  return searchGlobalMusic(`${rel} official audio`).then((relTracks) => {
                    collected.push(...relTracks.slice(0, 4))
                  })
                }
              }
            })
            .catch(() => {})
        )
      }

      // Query top preferred genre or latest search keyword for adjacent recommendations
      const discoveryQuery = topGenres[0]
        ? `${topGenres[0]} indie alternative hits`
        : this.profile.searchKeywords[0] || ''
      if (discoveryQuery) {
        tasks.push(
          searchGlobalMusic(discoveryQuery)
            .then((tracks) => {
              collected.push(...tracks.slice(0, 8))
            })
            .catch(() => {})
        )
      }

      await Promise.allSettled(tasks)
    } catch {}

    const deduped = deduplicateTracks(collected)
    if (deduped.length > 0) {
      try {
        localStorage.setItem(
          HYDRATED_POOL_KEY,
          JSON.stringify({ signature, updatedAt: Date.now(), tracks: deduped })
        )
      } catch {}
    }
    return deduped.length > 0 ? deduped : this.getCachedHydratedPool()
  }

  public recordPlay(track: Track) {
    if (!track) return
    const g = track.genre || 'Music'
    const a = track.artist || 'Artist'

    this.profile.genreWeights[g] = Math.min(25, (this.profile.genreWeights[g] || 0) + 1)
    this.profile.artistWeights[a] = Math.min(25, (this.profile.artistWeights[a] || 0) + 1.5)
    this.profile.playCounts[track.id] = (this.profile.playCounts[track.id] || 0) + 1

    if (this.profile.skipCounts[track.id]) {
      this.profile.skipCounts[track.id] = Math.max(0, this.profile.skipCounts[track.id] - 1)
    }
    this.saveProfile()
  }

  public recordLike(track: Track, isLiked: boolean) {
    if (!track) return
    const g = track.genre || 'Music'
    const a = track.artist || 'Artist'

    if (isLiked) {
      this.profile.genreWeights[g] = Math.min(25, (this.profile.genreWeights[g] || 0) + 3)
      this.profile.artistWeights[a] = Math.min(25, (this.profile.artistWeights[a] || 0) + 4)
      delete this.profile.skipCounts[track.id]
    } else {
      this.profile.genreWeights[g] = Math.max(0, (this.profile.genreWeights[g] || 0) - 2)
      this.profile.artistWeights[a] = Math.max(0, (this.profile.artistWeights[a] || 0) - 3)
    }
    this.saveProfile()
  }

  public recordSkip(track: Track) {
    if (!track) return
    const g = track.genre || 'Music'
    const a = track.artist || 'Artist'

    this.profile.skipCounts[track.id] = (this.profile.skipCounts[track.id] || 0) + 1
    this.profile.genreWeights[g] = Math.max(0, (this.profile.genreWeights[g] || 0) - 0.5)
    this.profile.artistWeights[a] = Math.max(0, (this.profile.artistWeights[a] || 0) - 0.8)
    this.saveProfile()
  }

  public recordSearch(query: string) {
    const clean = query.trim().toLowerCase()
    if (clean.length < 2) return
    const updated = [clean, ...this.profile.searchKeywords.filter((q) => q !== clean)].slice(0, 12)
    this.profile.searchKeywords = updated
    this.saveProfile()
  }

  public getTrackReason(track: Track, likedIds: Set<string>): string {
    if (likedIds.has(track.id)) return 'From your Liked Songs'
    const aWeight = this.profile.artistWeights[track.artist] || 0
    if (aWeight >= 2) return `Matches your interest in ${track.artist}`
    const gWeight = this.profile.genreWeights[track.genre || 'Music'] || 0
    if (gWeight >= 2 && track.genre) return `Based on your ${track.genre} listening`
    if ((this.profile.playCounts[track.id] || 0) === 0) return 'Fresh discovery outside your queue'
    return 'Fits your current session flow'
  }

  private scoreTrack(
    track: Track,
    likedIds: Set<string>,
    playlistArtistHits: Set<string>,
    playlistGenreHits: Set<string>
  ): number {
    const g = track.genre || 'Music'
    const a = track.artist || 'Artist'
    const pref = this.profile.discoveryPreference

    const gWeight = this.profile.genreWeights[g] || 0
    const aWeight = this.profile.artistWeights[a] || 0
    const plays = this.profile.playCounts[track.id] || 0
    const completed = this.profile.completedPlays[track.id] || 0
    const skips = this.profile.skipCounts[track.id] || 0
    const isLiked = likedIds.has(track.id)

    let score = gWeight * 2.1 + aWeight * 2.8 + completed * 2.2

    if (playlistArtistHits.has(a.toLowerCase())) score += 5
    if (playlistGenreHits.has(g.toLowerCase())) score += 3.5

    const hay = `${track.title} ${track.artist} ${track.genre}`.toLowerCase()
    for (let i = 0; i < Math.min(5, this.profile.searchKeywords.length); i++) {
      if (hay.includes(this.profile.searchKeywords[i])) {
        score += 4 - i * 0.5
      }
    }

    const timeGenres = getPreferredMixOrder()
    if (timeGenres.some((tg) => g.toLowerCase().includes(tg.toLowerCase()))) {
      score += 2
    }

    if (isLiked) score += pref === 'discover' ? -3 : 6

    if (pref === 'familiar') {
      score += plays * 3.2
    } else if (pref === 'discover') {
      score -= plays * 4.5
      if (plays === 0 && !isLiked) score += 8
    } else {
      score += Math.min(plays, 4) * 1.4
    }

    score -= skips * 6
    return score
  }

  public generatePersonalizedSections(
    history: Track[],
    likedTracks: Track[],
    playlists: Playlist[] = [],
    realtimePool: Track[] = []
  ): RecommendationSection[] {
    const liveRaw: Track[] = [...realtimePool, ...history, ...likedTracks]
    for (const pl of playlists) {
      liveRaw.push(...(pl.tracks || []))
    }
    for (const ca of CURATED_ARTISTS) {
      liveRaw.push(...ca.topTracks)
    }

    // Keep starter sample catalog purely as an offline/cold-start backstop when pool is small
    const poolRaw = liveRaw.length >= 10 ? liveRaw : [...liveRaw, ...SAMPLE_TRACKS]
    const allPool = deduplicateTracks(poolRaw)
    const likedIds = new Set(likedTracks.map((t) => t.id))

    const playlistArtistHits = new Set<string>()
    const playlistGenreHits = new Set<string>()
    for (const pl of playlists) {
      for (const pt of pl.tracks || []) {
        if (pt.artist) playlistArtistHits.add(pt.artist.toLowerCase())
        if (pt.genre) playlistGenreHits.add(pt.genre.toLowerCase())
      }
    }

    const eligiblePool = allPool.filter(
      (t) => likedIds.has(t.id) || (this.profile.skipCounts[t.id] || 0) < 2
    )

    const scoredPool = eligiblePool
      .map((t) => ({
        track: t,
        score: this.scoreTrack(t, likedIds, playlistArtistHits, playlistGenreHits),
      }))
      .sort((a, b) => b.score - a.score)

    const sections: RecommendationSection[] = []
    const pref = this.profile.discoveryPreference
    const hasPersonalData =
      history.length > 0 ||
      likedTracks.length > 0 ||
      playlists.some((p) => (p.tracks?.length || 0) > 0) ||
      this.profile.searchKeywords.length > 0

    const limitPerArtist = (tracks: Track[], maxPerArtist: number, take: number): Track[] => {
      const counts = new Map<string, number>()
      const out: Track[] = []
      for (const t of tracks) {
        const key = (t.artist || '').toLowerCase().trim()
        const c = counts.get(key) || 0
        if (c >= maxPerArtist) continue
        counts.set(key, c + 1)
        out.push(t)
        if (out.length >= take) break
      }
      return out
    }

    const topRecommended = limitPerArtist(
      scoredPool.map((x) => x.track),
      pref === 'familiar' ? 3 : 2,
      10
    )
    const modeLabel =
      pref === 'familiar'
        ? 'Your Familiar Favorites'
        : pref === 'discover'
          ? 'Fresh Discovery Picks'
          : hasPersonalData
            ? 'Recommended For You'
            : 'Featured Handpicked Mix'

    const modeSubtitle =
      pref === 'familiar'
        ? 'Focused on artists, likes, and replay favorites you return to'
        : pref === 'discover'
          ? 'Unheard tracks and adjacent genres tailored to your taste'
          : hasPersonalData
            ? 'Adapted dynamically from your plays, likes, playlists, and searches'
            : 'Play or like tracks to sharpen your personal RAIWAVE feed'

    if (topRecommended.length > 0) {
      sections.push({
        id: 'recommended-for-you',
        title: modeLabel,
        subtitle: modeSubtitle,
        reasonBadge: hasPersonalData ? 'Made For You' : 'Curated',
        tracks: topRecommended,
      })
    }

    // 2. Most Played (Genuine repeated plays only — never fabricated)
    const mostPlayedTracks = eligiblePool
      .filter((t) => (this.profile.playCounts[t.id] || 0) + (this.profile.completedPlays[t.id] || 0) >= 2)
      .sort(
        (a, b) =>
          (this.profile.playCounts[b.id] || 0) +
          (this.profile.completedPlays[b.id] || 0) * 2 -
          ((this.profile.playCounts[a.id] || 0) + (this.profile.completedPlays[a.id] || 0) * 2)
      )
      .slice(0, 8)

    if (mostPlayedTracks.length >= 2) {
      sections.push({
        id: 'your-most-played',
        title: 'Your Most Played',
        subtitle: 'Tracks you naturally replay most across sessions',
        reasonBadge: 'Heavy Rotation',
        tracks: mostPlayedTracks,
      })
    }

    // 3. Dedicated Top-Affinity Artist Showcase ("Because You Love [Artist]")
    const topArtist = this.getTopAffinityArtists(1)[0]
    if (topArtist) {
      const topArtistLower = topArtist.toLowerCase()
      const artistAffinityPicks = scoredPool
        .map((x) => x.track)
        .filter((t) => t.artist.toLowerCase() === topArtistLower)
        .slice(0, 8)

      if (artistAffinityPicks.length >= 2) {
        const artistWeight = Math.round(this.profile.artistWeights[topArtist] || 0)
        sections.push({
          id: 'because-you-love-artist',
          title: `Because You Love ${topArtist}`,
          subtitle: `Selected from your listening affinity (${artistWeight > 0 ? 'top artist match' : 'saved interest'})`,
          reasonBadge: 'Top Artist',
          tracks: artistAffinityPicks,
        })
      }
    }

    // 4. Similar Songs ("Because You Listened To [Latest Song]")
    const anchor = history[0] || likedTracks[0]
    if (anchor) {
      const targetGenre = (anchor.genre || '').toLowerCase()
      const anchorKey = normalizeTrackIdentity(anchor)
      const similarRaw = scoredPool
        .map((x) => x.track)
        .filter((t) => {
          if (normalizeTrackIdentity(t) === anchorKey) return false
          return (
            (targetGenre && (t.genre || '').toLowerCase().includes(targetGenre)) ||
            t.artist.toLowerCase() === anchor.artist.toLowerCase()
          )
        })
      const similarTracks = limitPerArtist(similarRaw, 2, 8)

      if (similarTracks.length >= 2) {
        sections.push({
          id: 'because-you-listened',
          title: `Similar To "${anchor.title}"`,
          subtitle: `Because you listened to ${anchor.artist} (${anchor.genre || 'Music'})`,
          reasonBadge: 'Similarity Match',
          tracks: similarTracks,
        })
      }
    }

    const topRecIds = new Set(topRecommended.map((t) => t.id))

    // 5. Hidden Gems (Unheard / low-play tracks aligned with preferred genres)
    if (hasPersonalData && pref !== 'familiar') {
      const gems = limitPerArtist(
        scoredPool
          .map((x) => x.track)
          .filter(
            (t) =>
              (this.profile.playCounts[t.id] || 0) === 0 &&
              !likedIds.has(t.id) &&
              !topRecIds.has(t.id)
          ),
        2,
        8
      )
      if (gems.length >= 3) {
        sections.push({
          id: 'hidden-gems-for-you',
          title: 'Hidden Gems For You',
          subtitle: 'Fresh releases and related cuts you have not played yet',
          reasonBadge: 'Discovery',
          tracks: gems,
        })
      }
    }

    const bengaliPicks = limitPerArtist(
      scoredPool.map((x) => x.track).filter((t) => isBengaliTrack(t)),
      3,
      8
    )

    if (bengaliPicks.length >= 2) {
      sections.push({
        id: 'bangla-waves',
        title: 'Bengali Music For You',
        subtitle: 'Bengali indie, acoustic, band, and modern hits tuned to your library',
        reasonBadge: 'Bangla Selection',
        tracks: bengaliPicks,
      })
    }

    const globalEnglishPicks = limitPerArtist(
      scoredPool.map((x) => x.track).filter((t) => !isBengaliTrack(t) && !topRecIds.has(t.id)),
      2,
      8
    )

    if (globalEnglishPicks.length >= 3) {
      sections.push({
        id: 'daily-discover-mix',
        title: pref === 'familiar' ? 'More From Your Vault' : 'English & Global Daily Mix',
        subtitle:
          pref === 'familiar'
            ? 'Familiar tracks from artists across your saved collection'
            : 'English, Indie & global cuts selected with artist variety',
        reasonBadge: pref === 'familiar' ? 'Vault Replay' : 'Daily Mix',
        tracks: globalEnglishPicks,
      })
    }

    return sections
  }
}

export const recommendationEngine = new RecommendationEngine()
