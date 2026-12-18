import React, { useState, useEffect, useMemo } from 'react'
import {
  Plus,
  Heart,
  Bookmark,
  ArrowDownToLine,
  CheckCircle2,
  Music,
  Trash2,
  BarChart3,
  Clock,
  Users,
  Disc,
  Sparkles,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { SAMPLE_ALBUMS } from '../../data/musicData'
import {
  artistService,
  CURATED_ARTISTS,
  FOLLOWED_ARTISTS_EVENT,
} from '../../services/artistService'
import {
  listeningStatsService,
  LISTENING_STATS_EVENT,
} from '../../services/listeningStatsService'
import { CreatePlaylistModal } from '../CreatePlaylistModal'
import { offlineService, formatBytes, type OfflineVaultItem } from '../../services/offlineService'
import { ArtworkImage } from '../ArtworkImage'
import { DownloadManagerPanel } from '../DownloadManagerPanel'

type LibraryTab = 'all' | 'offline' | 'playlists' | 'albums' | 'artists' | 'history' | 'insights'

export const LibraryView: React.FC = () => {
  const {
    userPlaylists,
    openPlaylist,
    openAlbum,
    openArtist,
    navigateTo,
    likedTracks,
    savedAlbums,
    history,
    clearHistory,
    userProfile,
    playTrack,
    offlineTrackIds,
    removeOffline,
  } = usePlayer()

  const [activeFilter, setActiveFilter] = useState<LibraryTab>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [vaultItems, setVaultItems] = useState<OfflineVaultItem[]>([])
  const [followedVersion, setFollowedVersion] = useState(0)
  const [statsVersion, setStatsVersion] = useState(0)

  useEffect(() => {
    offlineService.getOfflineVaultItems().then((items) => {
      setVaultItems(items)
    })
  }, [offlineTrackIds.length])

  useEffect(() => {
    const onFollow = () => setFollowedVersion((v) => v + 1)
    const onStats = () => setStatsVersion((v) => v + 1)
    window.addEventListener(FOLLOWED_ARTISTS_EVENT, onFollow)
    window.addEventListener(LISTENING_STATS_EVENT, onStats)
    return () => {
      window.removeEventListener(FOLLOWED_ARTISTS_EVENT, onFollow)
      window.removeEventListener(LISTENING_STATS_EVENT, onStats)
    }
  }, [])

  const savedOfflineTracks = useMemo(() => vaultItems.map((i) => i.track), [vaultItems])
  const totalVaultBytes = useMemo(
    () => vaultItems.reduce((sum, item) => sum + (item.sizeBytes || 0), 0),
    [vaultItems]
  )

  const followedArtists = useMemo(() => {
    void followedVersion
    const savedProfiles = artistService.getFollowedArtists()
    const savedIds = artistService.getFollowedArtistIds()
    const merged = [...savedProfiles]
    for (const id of savedIds) {
      if (!merged.some((m) => m.id === id)) {
        const curated = CURATED_ARTISTS.find((ca) => ca.id === id)
        if (curated) {
          merged.push({
            id: curated.id,
            name: curated.name,
            avatarUrl: curated.avatarUrl,
            genre: curated.genre,
          })
        }
      }
    }
    return merged
  }, [followedVersion])

  const statsSnapshot = useMemo(() => {
    void statsVersion
    return {
      raw: listeningStatsService.getStats(),
      personality: listeningStatsService.getMusicPersonality(),
      topArtists: listeningStatsService.getTopArtists(5),
      topTracks: listeningStatsService.getTopTracks(5),
      topGenres: listeningStatsService.getTopGenres(5),
      weekly: listeningStatsService.getLast7DaysActivity(),
    }
  }, [statsVersion])

  const maxDailyMins = Math.max(1, ...statsSnapshot.weekly.map((d) => d.minutes))

  const filterTabs: Array<{ id: LibraryTab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'offline', label: `Offline (${offlineTrackIds.length})` },
    { id: 'playlists', label: `Playlists (${userPlaylists.length + 1})` },
    { id: 'albums', label: `Albums (${savedAlbums.length})` },
    { id: 'artists', label: `Followed (${followedArtists.length})` },
    { id: 'history', label: `History (${history.length})` },
    { id: 'insights', label: 'Insights' },
  ]

  return (
    <>
      <div className="p-3 sm:p-6 select-none space-y-5 pb-44 md:pb-28 max-w-7xl mx-auto w-full touch-pan-y">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA] flex-shrink-0">
              <Bookmark className="w-5 h-5" />
            </div>
            <div className="min-w-0 truncate">
              <h1 className="text-xl sm:text-2xl font-black text-white font-display tracking-tight truncate">
                Your Library
              </h1>
              <p className="text-[11px] sm:text-xs text-[#94A3B8] truncate">
                {userProfile.name ? `${userProfile.name} • Personal Collection` : 'Personal Collection & Offline Vault'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 text-white rounded-full text-xs font-bold font-heading transition-all hover:scale-105 active:scale-95 shadow-md shadow-[#8B5CF6]/25 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">New Playlist</span>
              <span className="xs:hidden">New</span>
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 -mx-1 px-1 touch-pan-y">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-heading transition-all cursor-pointer flex-shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white font-bold shadow-[0_0_14px_rgba(139,92,246,0.35)]'
                    : 'bg-[#0F111A] hover:bg-[#161926] text-[#94A3B8] hover:text-white border border-white/5 font-semibold'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Insights Tab: Music Personality & Sound Journey */}
        {(activeFilter === 'insights' || activeFilter === 'all') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#A78BFA]" />
                <h2 className="text-sm sm:text-base font-bold text-white font-display">
                  Music Personality & Sound Journey
                </h2>
              </div>
              {activeFilter === 'all' && (
                <button
                  onClick={() => setActiveFilter('insights')}
                  className="text-xs font-semibold text-[#A78BFA] hover:underline cursor-pointer"
                >
                  Full Report &rarr;
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Personality Archetype */}
              <div className="lg:col-span-2 p-5 rounded-2xl bg-gradient-to-br from-[#1B1336] via-[#0F111A] to-[#0B1726] border border-[#8B5CF6]/25 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[11px] font-bold text-[#A78BFA]">
                  <BarChart3 className="w-3.5 h-3.5" /> {statsSnapshot.personality.archetype}
                </span>
                <h3 className="text-lg sm:text-xl font-black text-white font-display">
                  {statsSnapshot.personality.headline}
                </h3>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {statsSnapshot.personality.description}
                </p>
                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#94A3B8]">
                  <span>
                    Listening Time:{' '}
                    <strong className="text-white">
                      {Math.round(statsSnapshot.raw.totalSecondsListened / 60)} min
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Tracks Played: <strong className="text-white">{statsSnapshot.raw.totalPlaysStarted}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Peak Window: <strong className="text-[#67E8F9]">{statsSnapshot.personality.peakTimeLabel}</strong>
                  </span>
                </div>
              </div>

              {/* 7-Day Real Activity Chart */}
              <div className="p-4 rounded-2xl bg-[#0F111A] border border-white/10 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-white font-heading">7-Day Listening</span>
                  <span className="text-[11px] text-[#94A3B8] font-mono">minutes/day</span>
                </div>
                <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
                  {statsSnapshot.weekly.map((day) => {
                    const heightPct = day.minutes > 0 ? Math.max(12, Math.round((day.minutes / maxDailyMins) * 100)) : 4
                    return (
                      <div key={day.dateKey} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            title={`${day.dateKey}: ${day.minutes} min`}
                            className={`w-full max-w-[20px] rounded-t-md transition-all ${
                              day.minutes > 0
                                ? 'bg-gradient-to-t from-[#8B5CF6] to-[#06B6D4]'
                                : 'bg-white/10'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[#94A3B8] font-mono">{day.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {activeFilter === 'insights' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#0F111A] border border-white/10 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                    Your Most Played Songs
                  </h4>
                  {statsSnapshot.topTracks.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">Play songs to populate your most played chart.</p>
                  ) : (
                    statsSnapshot.topTracks.map((t, idx) => (
                      <div
                        key={t.trackId}
                        onClick={() =>
                          playTrack({
                            id: t.trackId,
                            title: t.title,
                            artist: t.artist,
                            album: t.album || 'Single',
                            albumId: 'insights',
                            coverUrl: t.coverUrl || '',
                            duration: Math.max(30, Math.round(t.seconds)),
                            audioUrl: '',
                            genre: 'Music',
                            releaseYear: new Date().getFullYear(),
                          })
                        }
                        className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-white/5 cursor-pointer gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-mono text-[#A78BFA] w-4 shrink-0">{idx + 1}.</span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{t.title}</p>
                            <p className="text-[11px] text-[#94A3B8] truncate">{t.artist}</p>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-[#94A3B8] shrink-0">
                          {t.plays} {t.plays === 1 ? 'play' : 'plays'}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#0F111A] border border-white/10 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                    Your Most Played Artists
                  </h4>
                  {statsSnapshot.topArtists.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">Play songs to populate your real artist chart.</p>
                  ) : (
                    statsSnapshot.topArtists.map((a, idx) => (
                      <div
                        key={a.name}
                        onClick={() => openArtist(a.name)}
                        className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-white/5 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-mono text-[#A78BFA] w-4">{idx + 1}.</span>
                          <span className="text-xs font-semibold text-white truncate">{a.name}</span>
                        </div>
                        <span className="text-[11px] font-mono text-[#94A3B8]">
                          {Math.max(1, Math.round(a.seconds / 60))}m • {a.plays} plays
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#0F111A] border border-white/10 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                    Top Sound Signatures
                  </h4>
                  {statsSnapshot.topGenres.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">Genre breakdown appears as you listen.</p>
                  ) : (
                    statsSnapshot.topGenres.map((g) => (
                      <div key={g.genre} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">{g.genre}</span>
                          <span className="font-mono text-[#67E8F9]">{g.sharePct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] rounded-full"
                            style={{ width: `${g.sharePct}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Quick Liked Songs Banner */}
        {(activeFilter === 'all' || activeFilter === 'playlists') && (
          <div
            onClick={() => navigateTo('liked')}
            className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-900/30 via-[#161926] to-[#0F111A] border border-[#8B5CF6]/30 cursor-pointer group transition-all hover:border-[#8B5CF6]/60 flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform flex-shrink-0">
                <Heart className="w-6 h-6 sm:w-7 sm:h-7 text-white fill-white" />
              </div>
              <div className="min-w-0 truncate">
                <h3 className="text-sm sm:text-base font-bold text-white font-display group-hover:text-[#A78BFA] transition-colors truncate">
                  Liked Songs
                </h3>
                <p className="text-xs text-[#94A3B8] font-mono">
                  {likedTracks.length} {likedTracks.length === 1 ? 'track' : 'tracks'} saved
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#A78BFA] font-display uppercase tracking-wider group-hover:translate-x-1 transition-transform flex-shrink-0">
              Open &rarr;
            </span>
          </div>
        )}

        {/* Offline Downloads Vault Section */}
        {(activeFilter === 'all' || activeFilter === 'offline') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ArrowDownToLine className="w-4 h-4 text-[#06B6D4] flex-shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white font-display truncate">
                  Offline Music Vault ({vaultItems.length})
                </h2>
              </div>
              <span className="text-[11px] text-[#06B6D4] font-mono flex-shrink-0">
                {vaultItems.length > 0 ? `${formatBytes(totalVaultBytes)} verified` : 'Verified Offline Audio'}
              </span>
            </div>

            {vaultItems.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#0F111A]/60 border border-dashed border-white/10 text-center space-y-1">
                <Music className="w-7 h-7 text-[#94A3B8] mx-auto mb-1.5 opacity-60" />
                <p className="text-xs sm:text-sm font-semibold text-white font-heading">
                  No verified offline tracks saved yet
                </p>
                <p className="text-[11px] text-[#94A3B8] max-w-md mx-auto">
                  Tracks backed by downloadable audio streams can be saved here for internet-free playback.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {vaultItems.map(({ track, sizeBytes }) => (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, savedOfflineTracks)}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all"
                  >
                    <ArtworkImage
                      src={track.coverUrl}
                      title={track.title}
                      artist={track.artist}
                      album={track.album}
                      alt={track.title}
                      size="thumb"
                      className="w-11 h-11 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#A78BFA] transition-colors">
                        {track.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] truncate">
                        <span className="truncate">{track.artist}</span>
                        <span>•</span>
                        <span className="font-mono text-emerald-400/90 flex-shrink-0">
                          {formatBytes(sizeBytes)}
                        </span>
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeOffline(track.id)
                      }}
                      title="Remove download & reclaim storage"
                      className="p-1.5 rounded-lg text-white/45 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <DownloadManagerPanel vaultItems={vaultItems} />
          </section>
        )}

        {/* User Playlists */}
        {(activeFilter === 'all' || activeFilter === 'playlists') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-bold text-white font-display">
                Your Playlists ({userPlaylists.length})
              </h2>
            </div>

            {userPlaylists.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#0F111A]/60 border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Create your first personal playlist</p>
                  <p className="text-xs text-[#94A3B8]">Organize favorites by mood, genre, or late-night drive.</p>
                </div>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-[#8B5CF6] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  + Create Playlist
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {userPlaylists.map((pl) => {
                  const thumb = pl.coverUrl || pl.tracks[0]?.coverUrl || ''
                  return (
                    <div
                      key={pl.id}
                      onClick={() => openPlaylist(pl)}
                      className="p-3 rounded-2xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={pl.name}
                          className="w-full aspect-square object-cover rounded-xl mb-2.5 shadow group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div
                          className="w-full aspect-square rounded-xl mb-2.5 flex items-center justify-center border border-white/10"
                          style={{
                            background: `linear-gradient(135deg, ${pl.color || '#8B5CF6'}45 0%, #161926 100%)`,
                          }}
                        >
                          <Music className="w-9 h-9 text-white/75" />
                        </div>
                      )}
                      <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-[#A78BFA] transition-colors">
                        {pl.name}
                      </h4>
                      <p className="text-[11px] text-[#94A3B8] truncate font-mono">
                        {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* Saved Albums */}
        {(activeFilter === 'all' || activeFilter === 'albums') && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Disc className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="text-sm sm:text-base font-bold text-white font-display">
                Saved Albums ({savedAlbums.length})
              </h2>
            </div>

            {savedAlbums.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {savedAlbums.map((alb) => (
                  <div
                    key={alb.id}
                    onClick={() => openAlbum(alb)}
                    className="p-3 rounded-2xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                  >
                    <ArtworkImage
                      src={alb.coverUrl}
                      title={alb.title}
                      artist={alb.artist}
                      album={alb.title}
                      alt={alb.title}
                      size="card"
                      className="w-full aspect-square object-cover rounded-xl mb-2.5 shadow group-hover:scale-105 transition-transform duration-300"
                    />
                    <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-[#A78BFA] transition-colors">
                      {alb.title}
                    </h4>
                    <p
                      onClick={(e) => {
                        e.stopPropagation()
                        openArtist(alb.artist)
                      }}
                      className="text-[11px] text-[#94A3B8] truncate hover:text-white hover:underline cursor-pointer"
                    >
                      {alb.artist}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#94A3B8]">
                  Tap "Save Album" on any album page to pin it here. Featured releases to explore:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {SAMPLE_ALBUMS.map((alb) => (
                    <div
                      key={alb.id}
                      onClick={() => openAlbum(alb)}
                      className="p-3 rounded-2xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                    >
                      <ArtworkImage
                        src={alb.coverUrl}
                        title={alb.title}
                        artist={alb.artist}
                        album={alb.title}
                        alt={alb.title}
                        size="card"
                        className="w-full aspect-square object-cover rounded-xl mb-2.5 shadow group-hover:scale-105 transition-transform duration-300"
                      />
                      <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-[#A78BFA] transition-colors">
                        {alb.title}
                      </h4>
                      <p className="text-[11px] text-[#94A3B8] truncate">{alb.artist}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Followed Artists */}
        {(activeFilter === 'all' || activeFilter === 'artists') && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#06B6D4]" />
              <h2 className="text-sm sm:text-base font-bold text-white font-display">
                Followed Artists ({followedArtists.length})
              </h2>
            </div>

            {followedArtists.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {followedArtists.map((art) => (
                  <div
                    key={art.id}
                    onClick={() => openArtist(art.name)}
                    className="p-3.5 rounded-2xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 text-center shadow-lg"
                  >
                    {art.avatarUrl ? (
                      <ArtworkImage
                        src={art.avatarUrl}
                        artist={art.name}
                        alt={art.name}
                        size="thumb"
                        className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full object-cover mb-2.5 shadow-md group-hover:scale-105 transition-transform duration-300 border-2 border-[#8B5CF6]/25"
                      />
                    ) : (
                      <div className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-white font-black text-2xl mb-2.5">
                        {art.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-[#A78BFA] transition-colors">
                      {art.name}
                    </h4>
                    <p className="text-[11px] text-[#94A3B8] truncate">{art.genre || 'Following'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#0F111A]/60 border border-white/5 text-xs text-[#94A3B8]">
                Follow artists you enjoy to build your personal artist shelf. Quick suggestions:{' '}
                {CURATED_ARTISTS.slice(0, 4).map((ca, idx) => (
                  <button
                    key={ca.id}
                    onClick={() => openArtist(ca)}
                    className="text-[#A78BFA] hover:underline font-semibold cursor-pointer mx-1"
                  >
                    {ca.name}
                    {idx < 3 ? ',' : ''}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Recently Played History */}
        {(activeFilter === 'history' || activeFilter === 'all') && history.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#A78BFA]" />
                <h2 className="text-sm sm:text-base font-bold text-white font-display">
                  Listening History ({history.length})
                </h2>
              </div>
              <button
                onClick={clearHistory}
                className="text-xs font-semibold text-[#94A3B8] hover:text-red-300 cursor-pointer"
              >
                Clear History
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {history.slice(0, activeFilter === 'history' ? 30 : 9).map((t) => (
                <div
                  key={t.id}
                  onClick={() => playTrack(t, history)}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group"
                >
                  <ArtworkImage
                    src={t.coverUrl}
                    title={t.title}
                    artist={t.artist}
                    album={t.album}
                    alt={t.title}
                    size="thumb"
                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#A78BFA]">
                      {t.title}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate">{t.artist}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <CreatePlaylistModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  )
}
