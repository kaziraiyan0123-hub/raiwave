import type { Artist, Track, Album } from '../types'
import { SAMPLE_ARTISTS, SAMPLE_TRACKS, SAMPLE_ALBUMS } from '../data/musicData'
import { searchGlobalMusic } from './musicSearch'
import { getNetworkState } from '../utils/networkImage'

// Persistent Followed Artists Store
const FOLLOWED_ARTISTS_KEY = 'raiwave_followed_artists'
export const FOLLOWED_ARTISTS_EVENT = 'raiwave-followed-artists-change'

// Curated Artist Discographies & Profiles
export const CURATED_ARTISTS: Artist[] = [
  // 1. The Local Train
  {
    id: 'artist-the-local-train',
    name: 'The Local Train',
    avatarUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg',
    headerImage: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg',
    monthlyListeners: 0,
    isVerified: true,
    genre: 'Indie Rock / Hindi Indie',
    bio: 'The Local Train is an Indian indie rock band formed in 2008, widely known for Hindi songs including "Choo Lo", "Aaoge Tum Kabhi", and "Aaftaab".',
    topTracks: [
      {
        id: 'yt-tlt-choo-lo',
        title: 'Choo Lo',
        artist: 'The Local Train',
        artistId: 'artist-the-local-train',
        album: 'Aalas Ka Pedh',
        albumId: 'album-aalas-ka-pedh',
        duration: 234,
        coverUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg',
        youtubeId: 'sFMRqxCexDk',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2015,
        color: '#8b5cf6',
      },
      {
        id: 'yt-tlt-aaoge-tum-kabhi',
        title: 'Aaoge Tum Kabhi',
        artist: 'The Local Train',
        artistId: 'artist-the-local-train',
        album: 'Aalas Ka Pedh',
        albumId: 'album-aalas-ka-pedh',
        duration: 314,
        coverUrl: 'https://img.youtube.com/vi/x_eK_g11UeU/hqdefault.jpg',
        youtubeId: 'x_eK_g11UeU',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2015,
        color: '#6366f1',
      },
      {
        id: 'yt-tlt-aaftaab',
        title: 'Aaftaab',
        artist: 'The Local Train',
        artistId: 'artist-the-local-train',
        album: 'Vaaqif',
        albumId: 'album-vaaqif',
        duration: 238,
        coverUrl: 'https://img.youtube.com/vi/8ofvI9s9z20/hqdefault.jpg',
        youtubeId: '8ofvI9s9z20',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2018,
        color: '#f59e0b',
      },
      {
        id: 'yt-tlt-dil-mere',
        title: 'Dil Mere',
        artist: 'The Local Train',
        artistId: 'artist-the-local-train',
        album: 'Aalas Ka Pedh',
        albumId: 'album-aalas-ka-pedh',
        duration: 213,
        coverUrl: 'https://img.youtube.com/vi/qLCLvzTFx6A/hqdefault.jpg',
        youtubeId: 'qLCLvzTFx6A',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2015,
        color: '#10b981',
      },
      {
        id: 'yt-tlt-vaaqif',
        title: 'Vaaqif',
        artist: 'The Local Train',
        artistId: 'artist-the-local-train',
        album: 'Vaaqif',
        albumId: 'album-vaaqif',
        duration: 310,
        coverUrl: 'https://img.youtube.com/vi/O0b_rP9kYFc/hqdefault.jpg',
        youtubeId: 'O0b_rP9kYFc',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2018,
        color: '#ec4899',
      },
    ],
    albums: [
      {
        id: 'album-aalas-ka-pedh',
        title: 'Aalas Ka Pedh',
        artist: 'The Local Train',
        coverUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg',
        year: 2015,
        color: '#8b5cf6',
        tracks: [
          {
            id: 'yt-tlt-choo-lo',
            title: 'Choo Lo',
            artist: 'The Local Train',
            album: 'Aalas Ka Pedh',
            duration: 234,
            coverUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg',
            youtubeId: 'sFMRqxCexDk',
            source: 'youtube',
            genre: 'Indie Rock',
            releaseYear: 2015,
          },
          {
            id: 'yt-tlt-aaoge-tum-kabhi',
            title: 'Aaoge Tum Kabhi',
            artist: 'The Local Train',
            album: 'Aalas Ka Pedh',
            duration: 314,
            coverUrl: 'https://img.youtube.com/vi/x_eK_g11UeU/hqdefault.jpg',
            youtubeId: 'x_eK_g11UeU',
            source: 'youtube',
            genre: 'Indie Rock',
            releaseYear: 2015,
          },
          {
            id: 'yt-tlt-dil-mere',
            title: 'Dil Mere',
            artist: 'The Local Train',
            album: 'Aalas Ka Pedh',
            duration: 213,
            coverUrl: 'https://img.youtube.com/vi/qLCLvzTFx6A/hqdefault.jpg',
            youtubeId: 'qLCLvzTFx6A',
            source: 'youtube',
            genre: 'Indie Rock',
            releaseYear: 2015,
          },
        ],
      },
      {
        id: 'album-vaaqif',
        title: 'Vaaqif',
        artist: 'The Local Train',
        coverUrl: 'https://img.youtube.com/vi/8ofvI9s9z20/hqdefault.jpg',
        year: 2018,
        color: '#f59e0b',
        tracks: [
          {
            id: 'yt-tlt-aaftaab',
            title: 'Aaftaab',
            artist: 'The Local Train',
            album: 'Vaaqif',
            duration: 238,
            coverUrl: 'https://img.youtube.com/vi/8ofvI9s9z20/hqdefault.jpg',
            youtubeId: '8ofvI9s9z20',
            source: 'youtube',
            genre: 'Indie Rock',
            releaseYear: 2018,
          },
          {
            id: 'yt-tlt-vaaqif',
            title: 'Vaaqif',
            artist: 'The Local Train',
            album: 'Vaaqif',
            duration: 310,
            coverUrl: 'https://img.youtube.com/vi/O0b_rP9kYFc/hqdefault.jpg',
            youtubeId: 'O0b_rP9kYFc',
            source: 'youtube',
            genre: 'Indie Rock',
            releaseYear: 2018,
          },
        ],
      },
    ],
    singles: [
      {
        id: 'yt-tlt-single-khudi',
        title: 'Khudi',
        artist: 'The Local Train',
        album: 'Khudi - Single',
        duration: 298,
        coverUrl: 'https://img.youtube.com/vi/qLCLvzTFx6A/hqdefault.jpg',
        youtubeId: 'qLCLvzTFx6A',
        source: 'youtube',
        genre: 'Indie Rock',
        releaseYear: 2017,
      },
    ],
    relatedArtists: [
      { id: 'rel-anuv-jain', name: 'Anuv Jain', avatarUrl: '' },
      { id: 'rel-prateek-kuhad', name: 'Prateek Kuhad', avatarUrl: '' },
      { id: 'rel-when-chai-met-toast', name: 'When Chai Met Toast', avatarUrl: '' },
    ],
  },

  // 2. The Weeknd
  {
    ...SAMPLE_ARTISTS[0],
    isVerified: true,
    genre: 'R&B / Synthpop',
    albums: [SAMPLE_ALBUMS[0]],
    relatedArtists: [
      { id: 'rel-daft-punk', name: 'Daft Punk', avatarUrl: SAMPLE_TRACKS[2].coverUrl },
      { id: 'rel-dua-lipa', name: 'Dua Lipa', avatarUrl: SAMPLE_TRACKS[9].coverUrl },
    ],
  },

  // 3. Taylor Swift
  {
    ...SAMPLE_ARTISTS[1],
    isVerified: true,
    genre: 'Pop / Indie Folk',
    albums: [SAMPLE_ALBUMS[3]],
    relatedArtists: [
      { id: 'rel-ed-sheeran', name: 'Ed Sheeran', avatarUrl: SAMPLE_TRACKS[6].coverUrl },
      { id: 'rel-dua-lipa', name: 'Dua Lipa', avatarUrl: SAMPLE_TRACKS[9].coverUrl },
    ],
  },

  // 4. Arijit Singh
  {
    id: 'artist-arijit-singh',
    name: 'Arijit Singh',
    avatarUrl: 'https://img.youtube.com/vi/IJq0yyWug1k/hqdefault.jpg',
    headerImage: 'https://img.youtube.com/vi/BddP6PYo2gs/hqdefault.jpg',
    monthlyListeners: 0,
    isVerified: true,
    genre: 'Bollywood / Soulful Acoustic',
    bio: 'Arijit Singh is an Indian playback singer known for his Hindi and Bengali film recordings.',
    topTracks: [
      {
        id: 'yt-arijit-tum-hi-ho',
        title: 'Tum Hi Ho',
        artist: 'Arijit Singh',
        artistId: 'artist-arijit-singh',
        album: 'Aashiqui 2',
        duration: 262,
        coverUrl: 'https://img.youtube.com/vi/IJq0yyWug1k/hqdefault.jpg',
        youtubeId: 'IJq0yyWug1k',
        source: 'youtube',
        genre: 'Soulful Ballad',
        releaseYear: 2013,
        color: '#dc2626',
      },
      {
        id: 'yt-arijit-kesariya',
        title: 'Kesariya',
        artist: 'Arijit Singh',
        artistId: 'artist-arijit-singh',
        album: 'Brahmastra',
        duration: 268,
        coverUrl: 'https://img.youtube.com/vi/BddP6PYo2gs/hqdefault.jpg',
        youtubeId: 'BddP6PYo2gs',
        source: 'youtube',
        genre: 'Romantic',
        releaseYear: 2022,
        color: '#f59e0b',
      },
    ],
    albums: [
      {
        id: 'album-aashiqui2',
        title: 'Aashiqui 2',
        artist: 'Arijit Singh',
        coverUrl: 'https://img.youtube.com/vi/IJq0yyWug1k/hqdefault.jpg',
        year: 2013,
        color: '#dc2626',
        tracks: [],
      },
    ],
    relatedArtists: [
      { id: 'rel-the-local-train', name: 'The Local Train', avatarUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg' },
      { id: 'rel-anupam-roy', name: 'Anupam Roy', avatarUrl: 'https://img.youtube.com/vi/b_t0m6JzL-w/hqdefault.jpg' },
    ],
  },

  // 5. Anupam Roy (Bengali & Hindi Icon)
  {
    id: 'artist-anupam-roy',
    name: 'Anupam Roy',
    avatarUrl: 'https://img.youtube.com/vi/b_t0m6JzL-w/hqdefault.jpg',
    headerImage: 'https://img.youtube.com/vi/u4iW4vK1RQI/hqdefault.jpg',
    monthlyListeners: 0,
    isVerified: true,
    genre: 'Bengali Folk Rock / Acoustic',
    bio: 'Anupam Roy is an Indian lyricist, composer, and singer from Kolkata noted for Bengali acoustic and film music.',
    topTracks: [
      {
        id: 'yt-anupam-amake-amar-moto',
        title: 'Amake Amar Moto Thakte Dao',
        artist: 'Anupam Roy',
        artistId: 'artist-anupam-roy',
        album: 'Autograph',
        duration: 295,
        coverUrl: 'https://img.youtube.com/vi/b_t0m6JzL-w/hqdefault.jpg',
        youtubeId: 'b_t0m6JzL-w',
        source: 'youtube',
        genre: 'Bengali Rock',
        releaseYear: 2010,
        color: '#7c3aed',
      },
      {
        id: 'yt-anupam-boba-tunnel',
        title: 'Boba Tunnel',
        artist: 'Anupam Roy',
        artistId: 'artist-anupam-roy',
        album: 'Chotushkone',
        duration: 260,
        coverUrl: 'https://img.youtube.com/vi/u4iW4vK1RQI/hqdefault.jpg',
        youtubeId: 'u4iW4vK1RQI',
        source: 'youtube',
        genre: 'Bengali Acoustic',
        releaseYear: 2014,
        color: '#6366f1',
      },
    ],
    albums: [
      {
        id: 'album-autograph',
        title: 'Autograph',
        artist: 'Anupam Roy',
        coverUrl: 'https://img.youtube.com/vi/b_t0m6JzL-w/hqdefault.jpg',
        year: 2010,
        color: '#7c3aed',
        tracks: [],
      },
    ],
    relatedArtists: [
      { id: 'rel-arnob', name: 'Arnob', avatarUrl: '' },
      { id: 'rel-the-local-train', name: 'The Local Train', avatarUrl: 'https://img.youtube.com/vi/sFMRqxCexDk/hqdefault.jpg' },
    ],
  },
]

const ARTIST_CACHE_KEY = 'raiwave_artist_cache_v1'
const ALBUM_CACHE_KEY = 'raiwave_album_cache_v1'
const CACHE_TTL_MS = 1000 * 60 * 60 * 12 // 12 hours

// Combined catalog pool of known artists
const allKnownArtists: Artist[] = [...CURATED_ARTISTS]
for (const art of SAMPLE_ARTISTS) {
  if (!allKnownArtists.some((a) => a.name.toLowerCase() === art.name.toLowerCase())) {
    allKnownArtists.push(art)
  }
}

function normalizeArtistKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractPrimaryArtistName(rawArtist: string): string {
  const cleaned = rawArtist.trim()
  if (!cleaned) return 'Unknown Artist'
  // Preserve multi-word band names while splitting feat/comma/ampersand lists safely
  const parts = cleaned.split(/\s*(?:,|feat\.?|ft\.?|&|×| x )\s*/i).filter(Boolean)
  return (parts[0] || cleaned).trim()
}

function readLocalCache<T>(storageKey: string, itemKey: string): T | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, { ts: number; data: T }>
    const entry = map[itemKey]
    if (!entry) return null
    if (Date.now() - entry.ts > CACHE_TTL_MS && getNetworkState().isOnline) {
      return null
    }
    return entry.data
  } catch {
    return null
  }
}

function writeLocalCache<T>(storageKey: string, itemKey: string, data: T): void {
  try {
    const raw = localStorage.getItem(storageKey)
    const map: Record<string, { ts: number; data: T }> = raw ? JSON.parse(raw) : {}
    map[itemKey] = { ts: Date.now(), data }
    const keys = Object.keys(map)
    if (keys.length > 25) {
      const oldest = keys.sort((a, b) => map[a].ts - map[b].ts)[0]
      delete map[oldest]
    }
    localStorage.setItem(storageKey, JSON.stringify(map))
  } catch {
    // Ignore storage quota overflow
  }
}

function trackMatchesArtist(trackArtist: string, targetArtist: string): boolean {
  const ta = normalizeArtistKey(trackArtist)
  const target = normalizeArtistKey(targetArtist)
  if (!ta || !target) return false
  if (ta === target) return true
  const segments = ta.split(/\s*(?:,|feat\.?|ft\.?|&|\/)\s*/i).map((s) => s.trim())
  return segments.some((seg) => seg === target)
}

export const artistService = {
  /**
   * Get artist profile by Name or ID with curated + real remote metadata + offline cache
   */
  async getArtistProfile(nameOrId: string): Promise<Artist> {
    const rawInput = nameOrId.trim()
    const clean = normalizeArtistKey(rawInput)
    const cleanNoThe = clean.replace(/^the\s+/, '')

    const net = getNetworkState()

    // 1. Check matching curated/sample artist (used as immediate seed / offline fallback)
    const curatedFallback = allKnownArtists.find((a) => {
      const aNorm = normalizeArtistKey(a.name)
      const aNoThe = aNorm.replace(/^the\s+/, '')
      return (
        a.id.toLowerCase() === clean ||
        aNorm === clean ||
        (cleanNoThe.length >= 4 && aNoThe === cleanNoThe)
      )
    })

    // 2. Check persistent cached remote artist profile (essential for offline / Data Saver)
    const cached = readLocalCache<Artist>(ARTIST_CACHE_KEY, clean)
    if (cached && (!net.isOnline || net.isLowDataMode)) {
      return cached
    }

    if (!net.isOnline && curatedFallback) {
      return {
        ...curatedFallback,
        bannerUrl: curatedFallback.bannerUrl || curatedFallback.headerImage,
        genres: curatedFallback.genres || (curatedFallback.genre ? [curatedFallback.genre] : []),
      }
    }

    // 3. Query local catalog for exact matching artist tracks
    const localTracks = [
      ...(curatedFallback?.topTracks || []),
      ...SAMPLE_TRACKS.filter((t) => trackMatchesArtist(t.artist, rawInput)),
    ]

    // 4. Always query /api/yt-artist when online so even curated artists receive
    // verified Wikipedia bios, real artwork, full iTunes discographies, and live YT tracks.
    let remoteArtist: Partial<Artist> | null = null
    if (net.isOnline) {
      const targetName = curatedFallback?.name || rawInput
      const endpoints = [
        `/api/yt-artist?name=${encodeURIComponent(targetName)}${net.isLowDataMode ? '&lite=1' : ''}`,
        `https://raiwave.vercel.app/api/yt-artist?name=${encodeURIComponent(targetName)}${net.isLowDataMode ? '&lite=1' : ''}`,
      ]
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { signal: AbortSignal.timeout(6000) })
          if (res.ok) {
            const json = (await res.json()) as { artist?: Partial<Artist> }
            if (json.artist) {
              remoteArtist = json.artist
              break
            }
          }
        } catch {
          // Try next endpoint
        }
      }
    }

    if (cached && !remoteArtist) {
      return cached
    }
    if (!remoteArtist && curatedFallback) {
      return {
        ...curatedFallback,
        bannerUrl: curatedFallback.bannerUrl || curatedFallback.headerImage,
        genres: curatedFallback.genres || (curatedFallback.genre ? [curatedFallback.genre] : []),
      }
    }

    // Supplement playable top tracks via musicSearch only if /api/yt-artist yielded too few tracks
    let searchTracks: Track[] = []
    if (net.isOnline && (!remoteArtist?.topTracks || remoteArtist.topTracks.length < 4)) {
      try {
        const rawSearch = await searchGlobalMusic(rawInput)
        searchTracks = rawSearch.filter(
          (t) =>
            trackMatchesArtist(t.artist, rawInput) ||
            t.title.toLowerCase().includes(clean)
        )
      } catch {
        // Offline / failure fallback handled below
      }
    }

    // Blend curated top tracks if remote lacks verified streams, keeping real remote metadata primary
    const mergedTracks: Track[] = [...localTracks]
    const appendUnique = (list?: Track[]) => {
      for (const track of list || []) {
        const normT = `${track.title.toLowerCase().trim()}|${track.artist.toLowerCase().trim()}`
        if (
          !mergedTracks.some(
            (t) =>
              t.id === track.id ||
              `${t.title.toLowerCase().trim()}|${t.artist.toLowerCase().trim()}` === normT
          )
        ) {
          mergedTracks.push(track)
        }
      }
    }
    appendUnique(remoteArtist?.topTracks)
    appendUnique(searchTracks)

    const fallbackArt = mergedTracks[0]?.coverUrl || curatedFallback?.avatarUrl || ''
    const resolvedName = remoteArtist?.name || curatedFallback?.name || rawInput
    const primaryGenre =
      remoteArtist?.genre ||
      curatedFallback?.genre ||
      mergedTracks.find((t) => t.genre && t.genre !== 'Music')?.genre ||
      ''

    // Derive albums from merged tracks only if remote + curated discographies are both empty
    const remoteAlbums = remoteArtist?.albums || []
    const effectiveAlbums =
      remoteAlbums.length > 0 ? remoteAlbums : curatedFallback?.albums || []
    const derivedAlbumMap = new Map<string, Album>()
    if (effectiveAlbums.length === 0) {
      for (const t of mergedTracks) {
        if (t.album && !/^(single|top result)$/i.test(t.album)) {
          const existing = derivedAlbumMap.get(t.album)
          if (existing) {
            existing.tracks.push(t)
          } else {
            derivedAlbumMap.set(t.album, {
              id: `album-${encodeURIComponent(t.album.toLowerCase().slice(0, 20))}`,
              title: t.album,
              artist: t.artist || resolvedName,
              coverUrl: t.coverUrl,
              year: t.releaseYear || new Date().getFullYear(),
              color: t.color || '#8b5cf6',
              tracks: [t],
            })
          }
        }
      }
    }

    // Real related artists matching genre or curated links (never arbitrary unrelated slice)
    const relatedFromCatalog = (curatedFallback?.relatedArtists || [])
      .concat(
        allKnownArtists
          .filter(
            (a) =>
              normalizeArtistKey(a.name) !== clean &&
              primaryGenre &&
              a.genre?.toLowerCase().includes(primaryGenre.toLowerCase())
          )
          .slice(0, 4)
          .map((a) => ({
            id: a.id,
            name: a.name,
            avatarUrl: a.avatarUrl,
          }))
      )
      .filter(
        (rel, i, arr) =>
          normalizeArtistKey(rel.name) !== normalizeArtistKey(resolvedName) &&
          arr.findIndex((x) => normalizeArtistKey(x.name) === normalizeArtistKey(rel.name)) === i
      )
      .slice(0, 6)

    const mergedRelated = [
      ...(remoteArtist?.relatedArtists || []),
      ...relatedFromCatalog,
    ].filter(
      (rel, i, arr) =>
        normalizeArtistKey(rel.name) !== normalizeArtistKey(resolvedName) &&
        arr.findIndex((x) => normalizeArtistKey(x.name) === normalizeArtistKey(rel.name)) === i
    )

    const dynamicArtist: Artist = {
      id: curatedFallback?.id || remoteArtist?.id || `artist-${encodeURIComponent(clean.replace(/\s+/g, '-'))}`,
      name: resolvedName,
      avatarUrl: remoteArtist?.avatarUrl || fallbackArt,
      headerImage: remoteArtist?.headerImage || curatedFallback?.headerImage || fallbackArt,
      bannerUrl: remoteArtist?.bannerUrl || remoteArtist?.headerImage || curatedFallback?.headerImage || fallbackArt,
      monthlyListeners: remoteArtist?.monthlyListeners || 0,
      isVerified: Boolean(remoteArtist?.isVerified || curatedFallback?.isVerified || mergedTracks.length > 0),
      genre: primaryGenre || 'Music',
      genres: remoteArtist?.genres || (primaryGenre ? [primaryGenre] : []),
      bio: remoteArtist?.bio || curatedFallback?.bio || '',
      isFallbackBio: Boolean(!remoteArtist?.bio && !curatedFallback?.bio),
      topTracks: mergedTracks.slice(0, 15),
      albums: effectiveAlbums.length > 0 ? effectiveAlbums : Array.from(derivedAlbumMap.values()),
      eps: remoteArtist?.eps || curatedFallback?.eps || [],
      singles:
        remoteArtist?.singles && remoteArtist.singles.length > 0
          ? remoteArtist.singles
          : curatedFallback?.singles || mergedTracks.filter((t) => /single/i.test(t.album || '')),
      appearsOn: curatedFallback?.appearsOn || [],
      relatedArtists: mergedRelated.slice(0, 8),
    }

    if (mergedTracks.length > 0 || (dynamicArtist.albums && dynamicArtist.albums.length > 0)) {
      writeLocalCache(ARTIST_CACHE_KEY, clean, dynamicArtist)
    }

    return dynamicArtist
  },

  /**
   * Resolves tracks for an album that was fetched as metadata-only (e.g. iTunes collection or curated album stub)
   */
  async getAlbumTracks(album: Album): Promise<Track[]> {
    if (album.tracks && album.tracks.length > 0) {
      return album.tracks
    }

    const cacheKey = album.id.toLowerCase()
    const cached = readLocalCache<Track[]>(ALBUM_CACHE_KEY, cacheKey)
    if (cached && cached.length > 0) {
      return cached
    }

    // 1. Check local catalog tracks matching the album name
    const localMatches = SAMPLE_TRACKS.filter(
      (t) =>
        t.album.toLowerCase().includes(album.title.toLowerCase()) &&
        trackMatchesArtist(t.artist, album.artist)
    )
    if (localMatches.length >= 3) {
      writeLocalCache(ALBUM_CACHE_KEY, cacheKey, localMatches)
      return localMatches
    }

    const net = getNetworkState()
    if (!net.isOnline) {
      return localMatches
    }

    // 2. If it came from iTunes discography or known album title, look up official tracklist via /api/yt-artist
    if (album.id.startsWith('itunes-alb-')) {
      const endpoints = [
        `/api/yt-artist?albumId=${encodeURIComponent(album.id)}&artist=${encodeURIComponent(album.artist)}`,
        `https://raiwave.vercel.app/api/yt-artist?albumId=${encodeURIComponent(album.id)}&artist=${encodeURIComponent(album.artist)}`,
      ]
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { signal: AbortSignal.timeout(5000) })
          if (res.ok) {
            const json = (await res.json()) as { tracks?: Track[] }
            if (json.tracks && json.tracks.length > 0) {
              writeLocalCache(ALBUM_CACHE_KEY, cacheKey, json.tracks)
              return json.tracks
            }
          }
        } catch {
          // Try next endpoint
        }
      }
    }

    // 2b. Discover official iTunes album by title+artist if this album had a curated local ID (e.g. album-after-hours)
    try {
      const discEndpoints = [
        `/api/yt-artist?search=${encodeURIComponent(`${album.title} ${album.artist}`)}`,
        `https://raiwave.vercel.app/api/yt-artist?search=${encodeURIComponent(`${album.title} ${album.artist}`)}`,
      ]
      for (const dep of discEndpoints) {
        try {
          const dres = await fetch(dep, { signal: AbortSignal.timeout(4500) })
          if (!dres.ok) continue
          const djson = (await dres.json()) as { albums?: Album[] }
          const matchedAlb = (djson.albums || []).find(
            (a) =>
              a.title.toLowerCase().includes(album.title.toLowerCase()) ||
              album.title.toLowerCase().includes(a.title.toLowerCase())
          )
          if (matchedAlb?.id?.startsWith('itunes-alb-')) {
            const tEndpoints = [
              `/api/yt-artist?albumId=${encodeURIComponent(matchedAlb.id)}&artist=${encodeURIComponent(album.artist)}`,
              `https://raiwave.vercel.app/api/yt-artist?albumId=${encodeURIComponent(matchedAlb.id)}&artist=${encodeURIComponent(album.artist)}`,
            ]
            for (const tep of tEndpoints) {
              const tres = await fetch(tep, { signal: AbortSignal.timeout(5000) })
              if (tres.ok) {
                const tjson = (await tres.json()) as { tracks?: Track[] }
                if (tjson.tracks && tjson.tracks.length > 0) {
                  writeLocalCache(ALBUM_CACHE_KEY, cacheKey, tjson.tracks)
                  return tjson.tracks
                }
              }
            }
          }
          break
        } catch {
          // Try next
        }
      }
    } catch {
      // Fallback to global track search below
    }

    // 3. Query global search for the album title + artist
    try {
      const results = await searchGlobalMusic(`${album.title} ${album.artist} album`)
      const matched = results.filter(
        (t) =>
          trackMatchesArtist(t.artist, album.artist) ||
          t.title.toLowerCase().includes(album.title.toLowerCase()) ||
          t.album.toLowerCase().includes(album.title.toLowerCase())
      )
      const finalTracks = (matched.length > 0 ? matched : results).slice(0, 12)
      if (finalTracks.length > 0) {
        writeLocalCache(ALBUM_CACHE_KEY, cacheKey, finalTracks)
      }
      return finalTracks
    } catch {
      return localMatches
    }
  },

  getFollowedArtistIds(): string[] {
    try {
      const saved = localStorage.getItem(FOLLOWED_ARTISTS_KEY)
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  },

  getFollowedArtists(): Array<{ id: string; name: string; avatarUrl: string; genre?: string }> {
    try {
      const saved = localStorage.getItem('raiwave_followed_artists_data')
      const parsed = saved ? JSON.parse(saved) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  },

  /**
   * Check if user follows artist
   */
  isFollowing(artistId: string): boolean {
    return this.getFollowedArtistIds().includes(artistId)
  },

  /**
   * Toggle follow artist & broadcast change event
   */
  toggleFollow(
    artistOrId: string | { id: string; name: string; avatarUrl?: string; genre?: string }
  ): boolean {
    const artistId = typeof artistOrId === 'string' ? artistOrId : artistOrId.id
    if (!artistId) return false
    try {
      let ids = this.getFollowedArtistIds()
      let profiles = this.getFollowedArtists()
      let nowFollowing = false
      if (ids.includes(artistId)) {
        ids = ids.filter((id) => id !== artistId)
        profiles = profiles.filter((p) => p.id !== artistId)
        nowFollowing = false
      } else {
        ids.push(artistId)
        if (typeof artistOrId !== 'string' && artistOrId.name) {
          profiles = [
            {
              id: artistOrId.id,
              name: artistOrId.name,
              avatarUrl: artistOrId.avatarUrl || '',
              genre: artistOrId.genre,
            },
            ...profiles.filter((p) => p.id !== artistId),
          ]
        }
        nowFollowing = true
      }
      localStorage.setItem(FOLLOWED_ARTISTS_KEY, JSON.stringify(ids))
      localStorage.setItem('raiwave_followed_artists_data', JSON.stringify(profiles))
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(FOLLOWED_ARTISTS_EVENT, { detail: { ids, profiles } }))
      }
      return nowFollowing
    } catch {
      return false
    }
  },
}
