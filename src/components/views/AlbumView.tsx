import React, { useState } from 'react'
import {
  Play,
  Pause,
  Clock,
  Heart,
  ListPlus,
  ListStart,
  ChevronLeft,
  Shuffle,
  Bookmark,
  PlusCircle,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { EqualizerBars } from '../EqualizerBars'
import { ArtworkImage } from '../ArtworkImage'

export const AlbumView: React.FC = () => {
  const {
    selectedAlbum,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    isLiked,
    toggleLike,
    playNext,
    addToQueue,
    addAlbumToQueue,
    goBack,
    openArtist,
    isLoadingAlbum,
    isAlbumSaved,
    toggleSaveAlbum,
    userPlaylists,
    addTrackToPlaylist,
    showToast,
  } = usePlayer()

  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null)

  if (!selectedAlbum) {
    return (
      <div className="p-8 text-center text-[#94A3B8]">
        <p>No album selected.</p>
      </div>
    )
  }

  const tracks = selectedAlbum.tracks || []
  const isAlbumPlaying = isPlaying && tracks.some((t) => t.id === currentTrack?.id)
  const albumSaved = isAlbumSaved(selectedAlbum.id)

  const totalDurationSec = tracks.reduce((sum, t) => sum + (Number(t.duration) || 0), 0)
  const formatTotalRuntime = (secs: number) => {
    if (secs <= 0) return ''
    const mins = Math.floor(secs / 60)
    const hrs = Math.floor(mins / 60)
    const remMins = mins % 60
    return hrs > 0 ? `${hrs} hr ${remMins} min` : `${mins} min`
  }

  const handlePlayAll = () => {
    if (tracks.length === 0) return
    if (isAlbumPlaying) {
      togglePlay()
    } else {
      playTrack(tracks[0], tracks)
    }
  }

  const handleShuffleAlbum = () => {
    if (tracks.length === 0) return
    const copy = [...tracks]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    playTrack(copy[0], copy)
  }

  const handleSaveAllToPlaylist = (playlistId: string, playlistName: string) => {
    tracks.forEach((t) => addTrackToPlaylist(playlistId, t))
    showToast(`Added ${tracks.length} tracks to "${playlistName}"`)
    setPlaylistMenuTrackId(null)
  }

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div className="select-none pb-44 md:pb-28">
      {/* Header */}
      <div
        className="p-4 sm:p-8 flex flex-col md:flex-row items-start md:items-end gap-5 sm:gap-6 relative"
        style={{
          background: `linear-gradient(to bottom, ${selectedAlbum.color || '#6D28D9'} 0%, #08090F 100%)`,
        }}
      >
        <button
          onClick={goBack}
          className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md text-white text-xs font-semibold border border-white/15 active:scale-95 transition-all mb-1 cursor-pointer"
          title="Back"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="w-40 h-40 sm:w-56 sm:h-56 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0 border border-white/10">
          <ArtworkImage
            src={selectedAlbum.coverUrl}
            title={selectedAlbum.title}
            artist={selectedAlbum.artist}
            album={selectedAlbum.title}
            alt={selectedAlbum.title}
            size="hero"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col gap-2 min-w-0 w-full">
          <span className="text-xs uppercase font-extrabold tracking-wider text-[#A78BFA]">
            {selectedAlbum.releaseType ? selectedAlbum.releaseType.toUpperCase() : 'Album'}
          </span>
          <h1 className="text-2xl sm:text-5xl font-black text-white tracking-tight break-words font-display">
            {selectedAlbum.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#CBD5E1] mt-1">
            <span
              onClick={() => openArtist(selectedAlbum.artist)}
              className="text-white font-bold hover:underline hover:text-[#A78BFA] cursor-pointer"
            >
              {selectedAlbum.artist}
            </span>
            <span>•</span>
            <span>{selectedAlbum.year}</span>
            <span>•</span>
            <span>
              {isLoadingAlbum && tracks.length === 0 ? 'Loading tracklist...' : `${tracks.length} songs`}
            </span>
            {totalDurationSec > 0 && (
              <>
                <span>•</span>
                <span>{formatTotalRuntime(totalDurationSec)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 sm:px-8 py-4 sm:py-5 flex flex-wrap items-center gap-3 sm:gap-4 bg-[#08090F]">
        <button
          onClick={handlePlayAll}
          disabled={tracks.length === 0}
          className="w-14 h-14 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-xl shadow-[#8B5CF6]/25 cursor-pointer"
          title={isAlbumPlaying ? 'Pause album' : 'Play album'}
        >
          {isAlbumPlaying ? (
            <Pause className="w-6 h-6 fill-white text-white" />
          ) : (
            <Play className="w-6 h-6 fill-white text-white ml-1" />
          )}
        </button>

        <button
          onClick={handleShuffleAlbum}
          disabled={tracks.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white text-xs font-semibold transition-all active:scale-95 cursor-pointer"
          title="Shuffle album tracks"
        >
          <Shuffle className="w-4 h-4 text-[#06B6D4]" />
          <span>Shuffle</span>
        </button>

        <button
          onClick={() => toggleSaveAlbum(selectedAlbum)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
            albumSaved
              ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/40 text-[#A78BFA]'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-white'
          }`}
          title={albumSaved ? 'Remove album from Library' : 'Save album to Library'}
        >
          <Bookmark className={`w-4 h-4 ${albumSaved ? 'fill-[#8B5CF6] text-[#8B5CF6]' : 'text-[#94A3B8]'}`} />
          <span>{albumSaved ? 'Saved Album' : 'Save Album'}</span>
        </button>

        <button
          onClick={() => addAlbumToQueue(selectedAlbum)}
          disabled={tracks.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white text-xs font-semibold tracking-wide transition-all active:scale-95 cursor-pointer"
          title="Add all songs from this album to queue"
        >
          <ListPlus className="w-4 h-4 text-[#A78BFA]" />
          <span>Queue Album</span>
        </button>

        {userPlaylists.length > 0 && tracks.length > 0 && (
          <div className="relative">
            <button
              onClick={() =>
                setPlaylistMenuTrackId((cur) => (cur === '__ALBUM__' ? null : '__ALBUM__'))
              }
              className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-[#06B6D4]" />
              <span>Add to Playlist</span>
            </button>
            {playlistMenuTrackId === '__ALBUM__' && (
              <div className="absolute left-0 top-12 z-30 w-52 bg-[#161926] border border-white/10 rounded-xl shadow-2xl p-1.5 space-y-1">
                {userPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => handleSaveAllToPlaylist(pl.id, pl.name)}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-white hover:bg-[#8B5CF6]/20 truncate cursor-pointer"
                  >
                    + {pl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Track List */}
      <div className="px-4 sm:px-8 bg-[#08090F]">
        <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#94A3B8] border-b border-white/10 pb-2 px-3 sm:px-4 mb-2 tracking-wider">
          <div className="flex items-center gap-3">
            <span className="w-6 text-center">#</span>
            <span>Title</span>
          </div>
          <div className="flex justify-end pr-2">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="space-y-1">
          {isLoadingAlbum && tracks.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-7 h-7 rounded-full border-2 border-[#8B5CF6] border-t-transparent animate-spin mx-auto" />
              <p className="text-xs text-[#94A3B8]">Loading album tracklist...</p>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-12 text-center text-[#94A3B8]">
              <p className="text-sm font-semibold text-white">No tracks listed for this album yet</p>
              <p className="text-xs mt-1">Search "{selectedAlbum.title}" in Search to play individual tracks.</p>
            </div>
          ) : (
            tracks.map((track, idx) => {
              const isPlayingThis = currentTrack?.id === track.id && isPlaying
              const isSelectedThis = currentTrack?.id === track.id
              const liked = isLiked(track.id)

              return (
                <div
                  key={track.id}
                  onClick={() => {
                    if (isPlayingThis) togglePlay()
                    else playTrack(track, tracks)
                  }}
                  className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 rounded-xl hover:bg-[#12141D] group cursor-pointer transition-colors ${
                    isSelectedThis ? 'bg-[#12141D]/90 border border-[#8B5CF6]/30' : 'border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-6 text-center text-sm font-medium flex items-center justify-center flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          if (isPlayingThis) togglePlay()
                          else playTrack(track, tracks)
                        }}
                        className="hidden md:group-hover:flex items-center justify-center text-white"
                      >
                        {isPlayingThis ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
                      </button>
                      <div className="md:group-hover:hidden flex items-center justify-center">
                        {isPlayingThis ? (
                          <EqualizerBars size="sm" color="bg-[#8B5CF6]" />
                        ) : (
                          <span className={`${isSelectedThis ? 'text-[#8B5CF6] font-bold' : 'text-[#94A3B8]'}`}>
                            {idx + 1}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${isSelectedThis ? 'text-[#A78BFA]' : 'text-white'}`}>
                        {track.title}
                      </p>
                      <p
                        onClick={(e) => {
                          e.stopPropagation()
                          openArtist(track.artist)
                        }}
                        className="text-xs text-[#94A3B8] truncate hover:text-white hover:underline cursor-pointer"
                      >
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1 sm:gap-2 text-xs text-[#94A3B8] flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        playNext(track)
                      }}
                      className="md:opacity-0 md:group-hover:opacity-100 transition-all p-1.5 rounded-lg hover:bg-white/10 hover:text-[#A78BFA] active:scale-90 cursor-pointer"
                      title="Play track next"
                    >
                      <ListStart className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        addToQueue(track)
                      }}
                      className="md:opacity-0 md:group-hover:opacity-100 transition-all p-1.5 rounded-lg hover:bg-white/10 hover:text-[#A78BFA] active:scale-90 cursor-pointer"
                      title="Add track to queue"
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleLike(track.id, track)
                      }}
                      className={`p-1.5 rounded-lg hover:bg-white/10 transition-all cursor-pointer ${
                        liked ? 'opacity-100' : 'md:opacity-0 md:group-hover:opacity-100'
                      }`}
                      title={liked ? 'Unlike' : 'Like song'}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'text-[#8B5CF6] fill-[#8B5CF6]' : 'hover:text-white'}`} />
                    </button>
                    <span className="font-mono hidden sm:inline w-10 text-right">{formatDuration(track.duration)}</span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
