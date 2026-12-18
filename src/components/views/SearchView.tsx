import React, { useState, useEffect, useRef } from 'react'
import {
  Play,
  Pause,
  Heart,
  Loader2,
  ListPlus,
  ListStart,
  MoreVertical,
  Music,
  Clock,
  X,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { SAMPLE_TRACKS, SAMPLE_ARTISTS, SAMPLE_ALBUMS, GENRE_CATEGORIES } from '../../data/musicData'
import { CURATED_ARTISTS } from '../../services/artistService'
import {
  searchGlobalMusic,
  searchGlobalArtistsAndAlbums,
  type DiscoverySearchResults,
} from '../../services/musicSearch'
import { recommendationEngine } from '../../services/recommendationEngine'
import { useNetworkStatus } from '../../hooks/useNetworkStatus'
import { ArtworkImage } from '../ArtworkImage'
import type { Track } from '../../types'
import { EqualizerBars } from '../EqualizerBars'

const RECENT_SEARCHES_KEY = 'raiwave_recent_searches_v1'

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, 8) : []
  } catch {
    return []
  }
}

export const SearchView: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    openAlbum,
    openArtist,
    isLiked,
    toggleLike,
    toggleMobilePlayer,
    playNext,
    addToQueue,
    saveOffline,
  } = usePlayer()

  const { isOnline } = useNetworkStatus()
  const [onlineResults, setOnlineResults] = useState<Track[]>([])
  const [discoveryResults, setDiscoveryResults] = useState<DiscoverySearchResults>({
    artists: [],
    albums: [],
  })
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches())
  const [isSearchingOnline, setIsSearchingOnline] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [activeTab, setActiveTab] = useState<'all' | 'songs' | 'artists' | 'albums'>('all')
  const [activeMenuTrackId, setActiveMenuTrackId] = useState<string | null>(null)

  const recordRecentSearchTerm = (term: string) => {
    const clean = term.trim()
    if (clean.length < 2) return
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8)
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const clearRecentSearches = () => {
    setRecentSearches([])
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY)
    } catch {}
  }

  const abortControllerRef = useRef<AbortController | null>(null)

  // Close open song dropdown on outside click or Escape
  useEffect(() => {
    if (!activeMenuTrackId) return
    const closeMenu = (e: MouseEvent) => {
      const target = e.target as Element | null
      if (target?.closest?.('[data-track-menu]')) return
      setActiveMenuTrackId(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMenuTrackId(null)
    }
    window.addEventListener('click', closeMenu)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', closeMenu)
      window.removeEventListener('keydown', onKey)
    }
  }, [activeMenuTrackId])

  const q = searchQuery.toLowerCase().trim()

  // Local tracks search
  const localFilteredTracks = q
    ? SAMPLE_TRACKS.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      )
    : []

  // Combine curated and sample artists for comprehensive search
  const combinedArtistsPool = [...CURATED_ARTISTS]
  for (const art of SAMPLE_ARTISTS) {
    if (!combinedArtistsPool.some((a) => a.name.toLowerCase() === art.name.toLowerCase())) {
      combinedArtistsPool.push(art)
    }
  }

  const localMatchedArtists = q
    ? combinedArtistsPool.filter(
        (a) => a.name.toLowerCase().includes(q) || a.bio.toLowerCase().includes(q)
      )
    : []

  const filteredArtists = (() => {
    const map = new Map<string, { id: string; name: string; avatarUrl: string; isVerified?: boolean; genre?: string }>()
    for (const a of localMatchedArtists) {
      map.set(a.name.toLowerCase(), a)
    }
    for (const oa of discoveryResults.artists) {
      if (!map.has(oa.name.toLowerCase())) {
        map.set(oa.name.toLowerCase(), oa)
      }
    }
    return Array.from(map.values())
  })()

  const localMatchedAlbums = q
    ? SAMPLE_ALBUMS.filter(
        (a) => a.title.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q)
      )
    : []

  const filteredAlbums = (() => {
    const seen = new Set<string>()
    const out = []
    for (const alb of [...localMatchedAlbums, ...discoveryResults.albums]) {
      const k = `${alb.title.toLowerCase()}|${alb.artist.toLowerCase()}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push(alb)
      }
    }
    return out
  })()

  // Debounced online search with AbortController & search affinity tracking
  useEffect(() => {
    if (!q) {
      setOnlineResults([])
      setDiscoveryResults({ artists: [], albums: [] })
      setIsSearchingOnline(false)
      setSearchError(null)
      return
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsSearchingOnline(true)
    setSearchError(null)

    const timer = setTimeout(() => {
      Promise.all([
        searchGlobalMusic(q, controller.signal),
        searchGlobalArtistsAndAlbums(q, controller.signal),
      ])
        .then(([tracks, discovery]) => {
          if (!controller.signal.aborted) {
            setOnlineResults(tracks)
            setDiscoveryResults(discovery)
            setIsSearchingOnline(false)
            if (tracks.length > 0 || discovery.artists.length > 0) {
              recommendationEngine.recordSearch(q)
              recordRecentSearchTerm(searchQuery.trim())
            }
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setIsSearchingOnline(false)
            setSearchError(
              navigator.onLine ? 'Search timed out. Please retry.' : 'You are offline. Showing saved matches.'
            )
          }
        })
    }, 280)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, retryTick])

  // Prefer live online tracks when online; include sample local matches when offline or augmenting short lists
  const combinedTracks = (() => {
    const seed = !isOnline || onlineResults.length < 3 ? [...onlineResults, ...localFilteredTracks] : [...onlineResults]
    const seen = new Set<string>()
    const out: Track[] = []
    for (const track of seed) {
      const k = `${track.title.toLowerCase()}|${track.artist.toLowerCase()}`
      if (!seen.has(track.id) && !seen.has(k)) {
        seen.add(track.id)
        seen.add(k)
        out.push(track)
      }
    }
    return out
  })()

  const formatDuration = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00'
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div
      onTouchMove={() => {
        if (typeof document !== 'undefined' && document.activeElement instanceof HTMLInputElement) {
          document.activeElement.blur()
        }
      }}
      className="p-3 sm:p-6 select-none space-y-5 pb-44 md:pb-28 max-w-7xl mx-auto w-full touch-pan-y"
    >
      {/* Search Header */}
      {searchQuery && (
        <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white font-heading truncate">
              Results for <span className="text-[#A78BFA]">"{searchQuery}"</span>
            </h2>
            {isSearchingOnline && (
              <span className="flex items-center gap-1 text-[11px] text-[#94A3B8] flex-shrink-0">
                <Loader2 className="w-3 h-3 animate-spin text-[#8B5CF6]" />
                <span className="hidden sm:inline">Searching...</span>
              </span>
            )}
          </div>
          <button
            onClick={() => setSearchQuery('')}
            className="text-[11px] sm:text-xs text-[#94A3B8] hover:text-white underline flex-shrink-0 cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Filter Tabs when query is present */}
      {searchQuery && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 touch-pan-y">
          {(['all', 'songs', 'artists', 'albums'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 rounded-full text-xs font-heading capitalize transition-all cursor-pointer flex-shrink-0 ${
                activeTab === tab
                  ? 'bg-purple-600 text-white font-bold shadow-[0_0_10px_rgba(147,51,234,0.4)]'
                  : 'bg-[#12141D] hover:bg-[#181B27] text-[#94A3B8] hover:text-white border border-white/5'
              }`}
            >
              {tab === 'all'
                ? `All (${combinedTracks.length})`
                : tab === 'songs'
                ? `Songs (${combinedTracks.length})`
                : tab === 'artists'
                ? `Artists (${filteredArtists.length})`
                : `Albums (${filteredAlbums.length})`}
            </button>
          ))}
        </div>
      )}

      {/* Query Present */}
      {searchQuery ? (
        <div className="space-y-6">
          {(combinedTracks.length === 0 || searchError) && !isSearchingOnline && (
            <div className="p-6 sm:p-8 bg-[#12141D] rounded-2xl border border-white/5 text-center max-w-md mx-auto space-y-2.5">
              <Music className="w-8 h-8 text-[#94A3B8] mx-auto opacity-40" />
              <p className="text-sm font-bold text-white font-heading">
                {searchError
                  ? searchError
                  : !isOnline
                    ? `Offline — no cached match for "${searchQuery}"`
                    : `No songs found for "${searchQuery}"`}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {isOnline
                  ? 'Check spelling or try searching in English or বাংলা for another song or artist.'
                  : 'Connect to internet to search globally, or open Offline Vault in Library.'}
              </p>
              {isOnline && (
                <button
                  type="button"
                  onClick={() => setRetryTick((t) => t + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer mt-1"
                >
                  Retry Search
                </button>
              )}
            </div>
          )}

          {/* Songs List (Both Mobile & Desktop Optimized) */}
          {(activeTab === 'all' || activeTab === 'songs') && combinedTracks.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-white/60 uppercase tracking-wider font-heading">
                  Songs ({combinedTracks.length})
                </h3>
              </div>

              <div className="space-y-1.5">
                {combinedTracks.map((track) => {
                  const isTrackPlaying = currentTrack?.id === track.id && isPlaying
                  const isTrackSelected = currentTrack?.id === track.id
                  const liked = isLiked(track.id)
                  const isMenuOpen = activeMenuTrackId === track.id

                  return (
                    <div
                      key={track.id}
                      onClick={() => {
                        if (isTrackSelected) toggleMobilePlayer()
                        else playTrack(track, combinedTracks)
                      }}
                      className={`flex items-center justify-between p-2 sm:p-2.5 rounded-xl cursor-pointer active:scale-[0.99] transition-all border relative ${
                        isTrackSelected
                          ? 'bg-purple-950/40 border-purple-500/50 shadow-md'
                          : 'bg-[#12141D]/90 hover:bg-[#181B27] border-white/5'
                      }`}
                    >
                      {/* Left: Thumbnail & Song / Artist Info */}
                      <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                        <div className="relative w-11 h-11 sm:w-12 sm:h-12 flex-shrink-0 rounded-lg overflow-hidden shadow border border-white/10">
                          <ArtworkImage
                            src={track.coverUrl}
                            title={track.title}
                            artist={track.artist}
                            album={track.album}
                            alt={track.title}
                            size="thumb"
                            className="w-full h-full object-cover"
                          />
                          {isTrackPlaying && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                              <EqualizerBars size="sm" />
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col min-w-0 flex-1">
                          <p
                            className={`text-xs sm:text-sm font-bold truncate leading-tight font-heading ${
                              isTrackSelected ? 'text-purple-400' : 'text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5 truncate">
                            <span
                              onClick={(e) => {
                                e.stopPropagation()
                                openArtist(track.artist)
                              }}
                              className="text-[11px] sm:text-xs text-[#94A3B8] truncate hover:text-white hover:underline cursor-pointer"
                            >
                              {track.artist}
                            </span>
                            {track.album && (
                              <>
                                <span className="text-[#94A3B8]/40 text-[10px]">•</span>
                                <span className="text-[10px] text-[#94A3B8]/60 truncate hidden sm:inline">
                                  {track.album}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                        {/* Duration */}
                        <span className="text-[11px] font-mono text-[#94A3B8] hidden sm:inline pr-1">
                          {formatDuration(track.duration)}
                        </span>

                        {/* Like Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleLike(track.id, track)
                          }}
                          className="p-1.5 text-white/40 hover:text-white transition-colors cursor-pointer"
                          title={liked ? 'Unlike' : 'Like'}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              liked ? 'text-pink-500 fill-pink-500' : 'hover:scale-110'
                            }`}
                          />
                        </button>

                        {/* More Options / Add to Queue */}
                        <button
                          data-track-menu="1"
                          onClick={(e) => {
                            e.stopPropagation()
                            setActiveMenuTrackId(isMenuOpen ? null : track.id)
                          }}
                          className="p-1.5 text-white/40 hover:text-white transition-colors cursor-pointer"
                          title="More options"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>

                        {/* Play / Pause Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            if (isTrackPlaying) togglePlay()
                            else playTrack(track, combinedTracks)
                          }}
                          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                            isTrackPlaying
                              ? 'bg-white text-black shadow-md'
                              : 'bg-purple-600/30 text-purple-300 border border-purple-500/30 hover:bg-purple-600 hover:text-white'
                          }`}
                          title={isTrackPlaying ? 'Pause' : 'Play'}
                        >
                          {isTrackPlaying ? (
                            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current ml-0.5" />
                          )}
                        </button>

                        {/* Dropdown Menu */}
                        {isMenuOpen && (
                          <div
                            data-track-menu="1"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-2 top-12 z-30 w-44 bg-[#12141D] border border-white/10 rounded-xl shadow-2xl p-1 animate-in fade-in zoom-in-95 duration-150"
                          >
                            <button
                              onClick={() => {
                                playNext(track)
                                setActiveMenuTrackId(null)
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:text-white hover:bg-white/5 rounded-lg text-left cursor-pointer"
                            >
                              <ListStart className="w-3.5 h-3.5 text-purple-400" />
                              <span>Play Next</span>
                            </button>
                            <button
                              onClick={() => {
                                addToQueue(track)
                                setActiveMenuTrackId(null)
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:text-white hover:bg-white/5 rounded-lg text-left cursor-pointer"
                            >
                              <ListPlus className="w-3.5 h-3.5 text-purple-400" />
                              <span>Add to Queue</span>
                            </button>
                            <button
                              onClick={() => {
                                saveOffline(track)
                                setActiveMenuTrackId(null)
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:text-white hover:bg-white/5 rounded-lg text-left cursor-pointer"
                            >
                              <ListPlus className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Save Offline</span>
                            </button>
                            <button
                              onClick={() => {
                                openArtist(track.artist)
                                setActiveMenuTrackId(null)
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:text-white hover:bg-white/5 rounded-lg text-left cursor-pointer"
                            >
                              <Music className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Go to Artist</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Matching Artists */}
          {(activeTab === 'all' || activeTab === 'artists') && filteredArtists.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-xs font-bold text-white/60 uppercase tracking-wider font-heading px-1">
                Artists ({filteredArtists.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {filteredArtists.map((artist) => (
                  <div
                    key={artist.id}
                    onClick={() => openArtist(artist.name)}
                    className="bg-[#0F111A] hover:bg-[#161926] p-3.5 rounded-2xl cursor-pointer transition-all duration-200 group flex flex-col items-center border border-white/5 text-center shadow-lg hover:-translate-y-1"
                  >
                    {artist.avatarUrl ? (
                      <ArtworkImage
                        src={artist.avatarUrl}
                        title={artist.name}
                        artist={artist.name}
                        alt={artist.name}
                        size="card"
                        className="w-20 h-20 rounded-full object-cover mb-2.5 shadow border border-[#8B5CF6]/25 group-hover:scale-105 transition-transform"
                        fallbackClassName="w-20 h-20 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-white font-black text-2xl mb-2.5 shadow"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-white font-black text-2xl mb-2.5 shadow">
                        {artist.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <h4 className="font-bold text-xs sm:text-sm text-white font-heading truncate max-w-full group-hover:text-[#A78BFA] transition-colors">
                      {artist.name}
                    </h4>
                    <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                      {artist.genre || (artist.isVerified ? 'Verified Artist' : 'Artist')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Matching Albums */}
          {(activeTab === 'all' || activeTab === 'albums') && filteredAlbums.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-xs font-bold text-white/60 uppercase tracking-wider font-heading px-1">
                Albums ({filteredAlbums.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {filteredAlbums.map((album) => (
                  <div
                    key={album.id}
                    onClick={() => openAlbum(album)}
                    className="bg-[#0F111A] hover:bg-[#161926] p-3 rounded-2xl cursor-pointer transition-all duration-200 group flex flex-col border border-white/5 shadow-lg hover:-translate-y-1"
                  >
                    <div className="w-full aspect-square rounded-xl overflow-hidden mb-2 shadow border border-white/5">
                      <ArtworkImage
                        src={album.coverUrl}
                        title={album.title}
                        artist={album.artist}
                        album={album.title}
                        alt={album.title}
                        size="card"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <h4 className="font-bold text-xs sm:text-sm text-white font-heading truncate group-hover:text-[#A78BFA] transition-colors">
                      {album.title}
                    </h4>
                    <p
                      onClick={(e) => {
                        e.stopPropagation()
                        openArtist(album.artist)
                      }}
                      className="text-[11px] text-[#94A3B8] truncate hover:text-white hover:underline cursor-pointer"
                    >
                      {album.artist}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Empty Query: Recent Searches + Browse Genres */
        <div className="space-y-6">
          {recentSearches.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  <Clock className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>Recent Searches</span>
                </div>
                <button
                  onClick={clearRecentSearches}
                  className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    onClick={() => setSearchQuery(term)}
                    className="px-3 py-1.5 rounded-full bg-[#0F111A] hover:bg-[#161926] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm sm:text-base font-bold text-white font-heading">
              Browse Genres & Moods
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {GENRE_CATEGORIES.map((genre) => (
                <div
                  key={genre.id}
                  onClick={() => setSearchQuery(genre.name)}
                  style={{
                    background: `linear-gradient(135deg, ${genre.color}CC 0%, #0F111A 125%)`,
                  }}
                  className="h-28 sm:h-32 p-4 rounded-2xl cursor-pointer overflow-hidden relative transition-transform duration-200 hover:scale-[1.02] border border-white/10 shadow-lg flex flex-col justify-between select-none group"
                >
                  <span className="font-bold text-sm sm:text-base text-white font-heading tracking-tight break-words max-w-[85%] drop-shadow">
                    {genre.name}
                  </span>
                  <span className="text-[11px] text-white/75 font-medium">Explore live music &rarr;</span>
                  <div className="absolute -bottom-4 -right-3 text-6xl font-black text-white/10 pointer-events-none select-none font-display">
                    {genre.name.charAt(0)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
