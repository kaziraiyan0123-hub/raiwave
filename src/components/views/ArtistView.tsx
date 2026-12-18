import React, { useState, useEffect } from 'react'
import {
  Play,
  Pause,
  CheckCircle2,
  Heart,
  ChevronLeft,
  Shuffle,
  Radio,
  ListPlus,
  ListStart,
  MoreVertical,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { artistService } from '../../services/artistService'
import { searchGlobalMusic } from '../../services/musicSearch'
import { EqualizerBars } from '../EqualizerBars'
import { ArtworkImage } from '../ArtworkImage'

export const ArtistView: React.FC = () => {
  const {
    selectedArtist,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    isLiked,
    toggleLike,
    goBack,
    openAlbum,
    openArtist,
    playNext,
    addToQueue,
    showToast,
    isLoadingArtist,
  } = usePlayer()

  const [isFollowing, setIsFollowing] = useState(false)
  const [discographyFilter, setDiscographyFilter] = useState<'all' | 'albums' | 'eps' | 'singles'>('all')
  const [activeMenuTrackId, setActiveMenuTrackId] = useState<string | null>(null)

  useEffect(() => {
    if (selectedArtist) {
      setIsFollowing(artistService.isFollowing(selectedArtist.id))
    }
  }, [selectedArtist?.id])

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

  if (!selectedArtist) {
    return (
      <div className="p-8 text-center text-[#94A3B8]">
        <p>No artist selected.</p>
      </div>
    )
  }

  const tracks = selectedArtist.topTracks || []
  const albums = selectedArtist.albums || []
  const eps = selectedArtist.eps || []
  const singles = selectedArtist.singles || []
  const appearsOn = selectedArtist.appearsOn || []
  const isArtistPlaying = isPlaying && tracks.some((t) => t.id === currentTrack?.id)

  const handlePlayAll = () => {
    if (tracks.length === 0) return
    if (isArtistPlaying) {
      togglePlay()
    } else {
      playTrack(tracks[0], tracks)
    }
  }

  const handleShufflePlay = () => {
    if (tracks.length === 0) return
    const shuffled = [...tracks].sort(() => Math.random() - 0.5)
    playTrack(shuffled[0], shuffled)
    showToast(`Shuffling tracks by ${selectedArtist.name}`)
  }

  const handleArtistRadio = async () => {
    if (tracks.length === 0) return
    showToast(`Building ${selectedArtist.name} Radio...`)
    const seedTracks = [...tracks]
    try {
      const relatedNames = (selectedArtist.relatedArtists || []).slice(0, 2).map((r) => r.name)
      const radioQuery =
        relatedNames.length > 0
          ? `${relatedNames[0]} official audio`
          : `${selectedArtist.genre || selectedArtist.name} indie hits`
      const extraTracks = await searchGlobalMusic(radioQuery)
      const seen = new Set(seedTracks.map((t) => t.id))
      const blended: typeof seedTracks = []
      const filteredExtra = extraTracks.filter(
        (t) => !seen.has(t.id) && t.title.toLowerCase() !== seedTracks[0]?.title.toLowerCase()
      )
      const maxLen = Math.max(seedTracks.length, filteredExtra.length)
      for (let i = 0; i < maxLen; i++) {
        if (seedTracks[i]) blended.push(seedTracks[i])
        if (filteredExtra[i]) blended.push(filteredExtra[i])
      }
      playTrack(blended[0], blended)
      showToast(`Started ${selectedArtist.name} Radio (${blended.length} tracks)`)
    } catch {
      playTrack(seedTracks[0], seedTracks)
      showToast(`Started ${selectedArtist.name} Radio`)
    }
  }

  const handleToggleFollow = () => {
    const next = artistService.toggleFollow(selectedArtist)
    setIsFollowing(next)
    showToast(next ? `Following ${selectedArtist.name}` : `Unfollowed ${selectedArtist.name}`)
  }

  const formatDuration = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00'
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  // Filtered discography releases
  const displayedAlbums =
    discographyFilter === 'singles' || discographyFilter === 'eps' ? [] : albums
  const displayedEps =
    discographyFilter === 'albums' || discographyFilter === 'singles' ? [] : eps
  const displayedSingles =
    discographyFilter === 'albums' || discographyFilter === 'eps' ? [] : singles

  return (
    <div className="select-none pb-44 md:pb-28 w-full max-w-full touch-pan-y">
      {/* 1. Immersive Hero Banner with Gradient Fade */}
      <div
        className="relative min-h-[260px] sm:min-h-[320px] flex items-end p-4 sm:p-8 overflow-hidden touch-pan-y bg-[#131024]"
        style={{
          backgroundImage:
            'linear-gradient(135deg, rgba(124,58,237,0.35) 0%, rgba(19,16,36,0.92) 65%, #0B0D13 100%)',
        }}
      >
        <ArtworkImage
          src={selectedArtist.headerImage || selectedArtist.avatarUrl}
          artist={selectedArtist.name}
          title={selectedArtist.topTracks?.[0]?.title}
          alt={selectedArtist.name}
          size="hero"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackClassName="absolute inset-0 w-full h-full bg-gradient-to-br from-[#2E1A47] via-[#131024] to-[#0B0D13] flex items-center justify-center opacity-70"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to bottom, rgba(11,13,19,0.28) 0%, rgba(11,13,19,0.82) 65%, #0B0D13 100%)',
          }}
        />
        {/* Mobile In-Page Back Button */}
        <button
          onClick={goBack}
          className="md:hidden absolute top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold border border-white/15 active:scale-95 transition-all cursor-pointer"
          title="Back"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="relative z-10 space-y-2 max-w-3xl">
          {selectedArtist.isVerified && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-400">
              <CheckCircle2 className="w-4 h-4 fill-purple-400 text-black" />
              <span className="text-white font-medium">Verified Artist</span>
            </div>
          )}

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-tight font-display drop-shadow-md">
            {selectedArtist.name}
          </h1>

          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#94A3B8]">
            <span>
              {isLoadingArtist
                ? 'Loading artist profile...'
                : selectedArtist.monthlyListeners > 0
                  ? `${selectedArtist.monthlyListeners.toLocaleString()} monthly listeners`
                  : `${tracks.length > 0 ? `${tracks.length} top tracks` : 'Artist Catalog'} • RAIWAVE`}
            </span>
            {selectedArtist.genre && (
              <>
                <span>•</span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 text-[11px]">
                  {selectedArtist.genre}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Action Controls Bar */}
      <div className="px-4 sm:px-8 py-4 flex items-center gap-3 sm:gap-4 bg-[#0B0D13] flex-wrap">
        {/* Play Button */}
        <button
          onClick={handlePlayAll}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-lg shadow-purple-600/30 cursor-pointer"
          title={isArtistPlaying ? 'Pause' : 'Play Artist'}
        >
          {isArtistPlaying ? (
            <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
          ) : (
            <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
          )}
        </button>

        {/* Shuffle Button */}
        <button
          onClick={handleShufflePlay}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/5 hover:bg-white/10 text-white flex items-center justify-center border border-white/10 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          title="Shuffle Play"
        >
          <Shuffle className="w-4 h-4 sm:w-5 sm:h-5 text-purple-300" />
        </button>

        {/* Artist Radio Button */}
        <button
          onClick={handleArtistRadio}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 text-white text-xs font-semibold border border-white/10 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          title="Start Artist Radio"
        >
          <Radio className="w-3.5 h-3.5 text-purple-400" />
          <span className="hidden sm:inline">Artist Radio</span>
        </button>

        {/* Follow Button */}
        <button
          onClick={handleToggleFollow}
          className={`px-4 sm:px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer ${
            isFollowing
              ? 'border-purple-500 text-purple-400 bg-purple-500/10 hover:border-white hover:text-white'
              : 'border-white/20 text-white hover:border-purple-400 hover:text-purple-400 hover:scale-105'
          }`}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
      </div>

      {/* 3. Content Body */}
      <div className="px-4 sm:px-8 space-y-8 bg-[#0B0D13]">
        {/* Popular Songs Section */}
        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold text-white font-display">Popular Songs</h2>

          {isLoadingArtist && tracks.length === 0 ? (
            <div className="py-10 text-center space-y-2 rounded-2xl bg-[#12141D]/60 border border-white/5">
              <div className="w-7 h-7 rounded-full border-2 border-purple-500 border-t-transparent animate-spin mx-auto" />
              <p className="text-xs text-[#94A3B8]">Fetching verified discography and tracks...</p>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-2xl bg-[#12141D]/50 border border-white/5 text-xs text-[#94A3B8]">
              No tracks found yet for {selectedArtist.name}.
            </div>
          ) : (
            <div className="space-y-1.5">
            {tracks.slice(0, 10).map((track, idx) => {
              const isPlayingThis = currentTrack?.id === track.id && isPlaying
              const isSelectedThis = currentTrack?.id === track.id
              const liked = isLiked(track.id)
              const isMenuOpen = activeMenuTrackId === track.id

              return (
                <div
                  key={track.id}
                  onClick={() => {
                    if (isPlayingThis) togglePlay()
                    else playTrack(track, tracks)
                  }}
                  className={`flex items-center justify-between p-2 sm:p-2.5 rounded-xl cursor-pointer transition-all border relative ${
                    isSelectedThis
                      ? 'bg-purple-950/40 border-purple-500/40'
                      : 'bg-[#12141D]/90 hover:bg-[#181B27] border-white/5'
                  }`}
                >
                  {/* Left: Ranking + Cover + Title + Album */}
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                    {/* Rank Number or Live Equalizer */}
                    <div className="w-5 text-center flex-shrink-0 flex items-center justify-center">
                      {isPlayingThis ? (
                        <EqualizerBars size="sm" color="bg-purple-400" />
                      ) : (
                        <span className="text-xs font-mono font-medium text-[#94A3B8]">
                          {idx < 9 ? `0${idx + 1}` : idx + 1}
                        </span>
                      )}
                    </div>

                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg overflow-hidden flex-shrink-0 shadow border border-white/5">
                      <ArtworkImage
                        src={track.coverUrl}
                        title={track.title}
                        artist={track.artist}
                        album={track.album}
                        alt={track.title}
                        size="thumb"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="truncate flex-1 min-w-0">
                      <p
                        className={`text-xs sm:text-sm font-semibold truncate font-heading ${
                          isSelectedThis ? 'text-purple-400' : 'text-white'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                        {track.album || selectedArtist.name}
                      </p>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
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
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          liked ? 'text-pink-500 fill-pink-500' : 'hover:scale-110'
                        }`}
                      />
                    </button>

                    {/* Options Menu Button */}
                    <button
                      data-track-menu="1"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveMenuTrackId(isMenuOpen ? null : track.id)
                      }}
                      className="p-1.5 text-white/40 hover:text-white transition-colors cursor-pointer"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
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
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          )}
        </section>

        {/* Discography Section (Albums, EPs & Singles) */}
        {(albums.length > 0 || eps.length > 0 || singles.length > 0) && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 className="text-lg sm:text-xl font-bold text-white font-display">Discography</h2>

              {/* Mobile-safe horizontal scrollable Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
                {(['all', 'albums', 'eps', 'singles'] as const)
                  .filter((tab) => (tab === 'eps' ? eps.length > 0 : true))
                  .map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setDiscographyFilter(tab)}
                      className={`px-3 py-1 rounded-full text-xs font-heading capitalize whitespace-nowrap flex-shrink-0 transition-all cursor-pointer ${
                        discographyFilter === tab
                          ? 'bg-purple-600 text-white font-bold'
                          : 'bg-white/5 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {tab === 'all'
                        ? 'All Releases'
                        : tab === 'albums'
                          ? `Albums (${albums.length})`
                          : tab === 'eps'
                            ? `EPs (${eps.length})`
                            : `Singles (${singles.length})`}
                    </button>
                  ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {displayedAlbums.map((album) => (
                <div
                  key={album.id}
                  onClick={() => openAlbum(album)}
                  className="p-3 rounded-2xl bg-[#12141D] hover:bg-[#181B27] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden mb-2.5 shadow border border-white/5">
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
                  <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-purple-400 transition-colors">
                    {album.title}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                    Album • {album.year}
                  </p>
                </div>
              ))}

              {displayedEps.map((ep) => (
                <div
                  key={ep.id}
                  onClick={() => openAlbum(ep)}
                  className="p-3 rounded-2xl bg-[#12141D] hover:bg-[#181B27] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden mb-2.5 shadow border border-white/5">
                    <ArtworkImage
                      src={ep.coverUrl}
                      title={ep.title}
                      artist={ep.artist}
                      album={ep.title}
                      alt={ep.title}
                      size="card"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-purple-400 transition-colors">
                    {ep.title}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                    EP • {ep.year}
                  </p>
                </div>
              ))}

              {displayedSingles.map((single) => (
                <div
                  key={single.id}
                  onClick={() => playTrack(single, tracks.length > 0 ? tracks : singles)}
                  className="p-3 rounded-2xl bg-[#12141D] hover:bg-[#181B27] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden mb-2.5 shadow border border-white/5">
                    <ArtworkImage
                      src={single.coverUrl}
                      title={single.title}
                      artist={single.artist}
                      album={single.album}
                      alt={single.title}
                      size="card"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-purple-400 transition-colors">
                    {single.title}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                    Single • {single.releaseYear || new Date().getFullYear()}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Appears On / Featured Releases */}
        {appearsOn.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white font-display">Appears On</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {appearsOn.map((item) => (
                <div
                  key={item.id}
                  onClick={() => openAlbum(item)}
                  className="p-3 rounded-2xl bg-[#12141D] hover:bg-[#181B27] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 shadow-lg"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden mb-2.5 shadow border border-white/5">
                    <ArtworkImage
                      src={item.coverUrl}
                      title={item.title}
                      artist={item.artist}
                      album={item.title}
                      alt={item.title}
                      size="card"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-purple-400 transition-colors">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                    Featured • {item.year}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Similar / Related Artists */}
        {selectedArtist.relatedArtists && selectedArtist.relatedArtists.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-white font-display">
              Fans Also Like
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {selectedArtist.relatedArtists.map((rel) => (
                <div
                  key={rel.id}
                  onClick={() => openArtist(rel.name)}
                  className="p-3 rounded-2xl bg-[#12141D] hover:bg-[#181B27] border border-white/5 cursor-pointer group transition-all hover:-translate-y-1 text-center shadow-lg"
                >
                  {rel.avatarUrl ? (
                    <div className="w-20 h-20 mx-auto rounded-full overflow-hidden mb-2 shadow border border-purple-500/20">
                      <ArtworkImage
                        src={rel.avatarUrl}
                        title={rel.name}
                        artist={rel.name}
                        alt={rel.name}
                        size="thumb"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-20 mx-auto rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-white font-black text-xl mb-2 shadow">
                      {rel.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <h4 className="text-xs sm:text-sm font-bold text-white font-display truncate group-hover:text-purple-400 transition-colors">
                    {rel.name}
                  </h4>
                  <p className="text-[10px] text-[#94A3B8] mt-0.5">Artist</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* About Section (Real Wikipedia bio or honest catalog overview - never fabricated) */}
        <section className="pb-8 pt-4 border-t border-white/10 space-y-3">
          <h3 className="text-lg sm:text-xl font-bold text-white font-display">About</h3>
          <div className="bg-[#12141D] p-5 sm:p-6 rounded-2xl border border-white/5 max-w-2xl space-y-3">
            <div className="flex items-center gap-3">
              {selectedArtist.avatarUrl ? (
                <img
                  src={selectedArtist.avatarUrl}
                  alt={selectedArtist.name}
                  className="w-14 h-14 rounded-full object-cover border border-purple-500/30"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-white font-bold text-lg">
                  {selectedArtist.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-bold text-white text-base font-display">
                  {selectedArtist.name}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {selectedArtist.monthlyListeners > 0
                    ? `${selectedArtist.monthlyListeners.toLocaleString()} monthly listeners`
                    : `${albums.length} albums • ${tracks.length} top tracks`}
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              {selectedArtist.bio ||
                `Verified releases, albums, and top tracks for ${selectedArtist.name} available to stream on RAIWAVE.`}
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
