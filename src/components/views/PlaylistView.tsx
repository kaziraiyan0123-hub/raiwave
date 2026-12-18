import React, { useState, useMemo } from 'react'
import {
  Play,
  Pause,
  Clock,
  Heart,
  Shuffle,
  Music,
  ListPlus,
  ListStart,
  ChevronLeft,
  Pencil,
  Trash2,
  Share2,
  ArrowUp,
  ArrowDown,
  Plus,
  Check,
  X,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { EqualizerBars } from '../EqualizerBars'
import { ArtworkImage } from '../ArtworkImage'

export const PlaylistView: React.FC = () => {
  const {
    selectedPlaylist,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    isLiked,
    toggleLike,
    isShuffle,
    toggleShuffle,
    toggleMobilePlayer,
    playNext,
    addToQueue,
    addPlaylistToQueue,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    updatePlaylist,
    deletePlaylist,
    realtimeRecommended,
    realtimeTopTracks,
    history,
    likedTracks,
    goBack,
    openArtist,
    showToast,
  } = usePlayer()

  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editColor, setEditColor] = useState('#8B5CF6')

  const recommendedAdditions = useMemo(() => {
    if (!selectedPlaylist) return []
    const existingIds = new Set(selectedPlaylist.tracks.map((t) => t.id))
    const pool = [...realtimeRecommended, ...realtimeTopTracks, ...likedTracks, ...history]
    const seen = new Set<string>()
    const picks = []
    for (const t of pool) {
      if (!t || !t.id || existingIds.has(t.id) || seen.has(t.id)) continue
      seen.add(t.id)
      picks.push(t)
      if (picks.length >= 6) break
    }
    return picks
  }, [selectedPlaylist, realtimeRecommended, realtimeTopTracks, likedTracks, history])

  if (!selectedPlaylist) {
    return (
      <div className="p-8 text-center text-[#94A3B8]">
        <p>No playlist selected.</p>
      </div>
    )
  }

  const tracks = selectedPlaylist.tracks
  const isCustom = Boolean(selectedPlaylist.isCustom)
  const heroArt = selectedPlaylist.coverUrl || tracks[0]?.coverUrl || ''
  const totalSeconds = tracks.reduce((acc, t) => acc + (t.duration || 0), 0)
  const totalMinutes = Math.floor(totalSeconds / 60)

  const isCurrentPlaylistPlaying = isPlaying && tracks.some((t) => t.id === currentTrack?.id)

  const handlePlayAll = () => {
    if (tracks.length === 0) return
    if (isCurrentPlaylistPlaying) {
      togglePlay()
    } else {
      playTrack(tracks[0], tracks)
    }
  }

  const handleStartEdit = () => {
    setEditName(selectedPlaylist.name)
    setEditDesc(selectedPlaylist.description)
    setEditColor(selectedPlaylist.color || '#8B5CF6')
    setIsEditing(true)
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editName.trim()) return
    updatePlaylist(selectedPlaylist.id, {
      name: editName.trim(),
      description: editDesc.trim(),
      color: editColor,
    })
    setIsEditing(false)
  }

  const handleSharePlaylist = async () => {
    const summary = `${selectedPlaylist.name} (${tracks.length} tracks) on RAIWAVE\n${tracks
      .slice(0, 5)
      .map((t, i) => `${i + 1}. ${t.title} — ${t.artist}`)
      .join('\n')}`
    if (navigator.share) {
      try {
        await navigator.share({
          title: selectedPlaylist.name,
          text: summary,
          url: window.location.href,
        })
        return
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(summary)
      showToast(`Copied "${selectedPlaylist.name}" tracklist to clipboard`)
    } catch {
      showToast('Share ready')
    }
  }

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div className="select-none pb-44 md:pb-28">
      {/* 1. Hero Header */}
      <div
        className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-end gap-6 transition-colors duration-500 relative"
        style={{
          background: `linear-gradient(to bottom, ${selectedPlaylist.color || '#6D28D9'} 0%, #08090F 100%)`,
        }}
      >
        <button
          onClick={goBack}
          className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md text-white text-xs font-semibold border border-white/15 active:scale-95 transition-all mb-2 cursor-pointer"
          title="Back"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {heroArt ? (
          <img
            src={heroArt}
            alt={selectedPlaylist.name}
            className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl object-cover shadow-2xl flex-shrink-0 border border-white/10"
          />
        ) : (
          <div
            className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl border border-white/15 shadow-2xl flex-shrink-0 flex flex-col items-center justify-center gap-2"
            style={{
              background: `linear-gradient(135deg, ${selectedPlaylist.color || '#8B5CF6'}55 0%, #161926 100%)`,
            }}
          >
            <Music className="w-14 h-14 text-white/85" />
            <span className="text-xs font-bold uppercase tracking-widest text-white/60">Playlist</span>
          </div>
        )}

        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <span className="text-xs uppercase font-extrabold tracking-wider text-[#A78BFA]">
            {isCustom ? 'Your Playlist' : 'Curated Playlist'}
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight break-words font-display">
            {selectedPlaylist.name}
          </h1>
          <p className="text-sm text-white/75 line-clamp-2 max-w-2xl">{selectedPlaylist.description}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85 mt-1">
            <span className="text-white font-bold">{selectedPlaylist.owner}</span>
            <span>•</span>
            <span>
              {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}
            </span>
            {totalMinutes > 0 && (
              <>
                <span>•</span>
                <span className="text-white/60">about {totalMinutes} min</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Inline Editor for Custom Playlists */}
      {isEditing && isCustom && (
        <form
          onSubmit={handleSaveEdit}
          className="mx-4 sm:mx-8 mt-4 p-4 rounded-2xl bg-[#0F111A] border border-[#8B5CF6]/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">Edit Playlist Details</span>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Playlist Name"
              className="bg-[#161926] border border-white/10 focus:border-[#8B5CF6] rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
              required
            />
            <input
              type="text"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="Description"
              className="bg-[#161926] border border-white/10 focus:border-[#8B5CF6] rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A3B8]">Accent:</span>
              {['#8B5CF6', '#6366F1', '#06B6D4', '#EC4899', '#10B981', '#F59E0B'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setEditColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer ${editColor === c ? 'ring-2 ring-white scale-110' : 'opacity-70'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-bold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Save Changes
            </button>
          </div>
        </form>
      )}

      {/* 2. Action Controls Bar */}
      <div className="px-4 sm:px-8 py-5 flex flex-wrap items-center gap-3 sm:gap-4 bg-[#08090F]">
        <button
          onClick={handlePlayAll}
          disabled={tracks.length === 0}
          className="w-14 h-14 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:bg-white/10 disabled:opacity-40 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-xl shadow-[#8B5CF6]/25 cursor-pointer"
          title={isCurrentPlaylistPlaying ? 'Pause playlist' : 'Play playlist'}
        >
          {isCurrentPlaylistPlaying ? (
            <Pause className="w-6 h-6 fill-white" />
          ) : (
            <Play className="w-6 h-6 fill-white ml-1" />
          )}
        </button>

        <button
          onClick={toggleShuffle}
          className={`p-2.5 rounded-full border transition-colors cursor-pointer ${
            isShuffle
              ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/40 text-[#A78BFA]'
              : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white'
          }`}
          title="Shuffle Playlist"
        >
          <Shuffle className="w-5 h-5" />
        </button>

        <button
          onClick={() => addPlaylistToQueue(selectedPlaylist)}
          disabled={tracks.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white text-xs font-semibold tracking-wide transition-all active:scale-95 cursor-pointer"
          title="Add all songs from this playlist to queue"
        >
          <ListPlus className="w-4 h-4 text-[#A78BFA]" />
          <span>Queue Playlist</span>
        </button>

        <button
          onClick={handleSharePlaylist}
          className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold transition-all cursor-pointer"
          title="Share playlist tracklist"
        >
          <Share2 className="w-4 h-4 text-[#06B6D4]" />
          <span className="hidden sm:inline">Share</span>
        </button>

        {isCustom && (
          <>
            <button
              onClick={handleStartEdit}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold transition-all cursor-pointer"
              title="Edit playlist details"
            >
              <Pencil className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span className="hidden sm:inline">Edit</span>
            </button>
            <button
              onClick={() => deletePlaylist(selectedPlaylist.id)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-300 text-xs font-semibold transition-all cursor-pointer"
              title="Delete playlist"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </>
        )}
      </div>

      {/* 3. Track List Table */}
      <div className="px-4 sm:px-8 bg-[#08090F] space-y-8">
        <div>
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-[#94A3B8] border-b border-white/10 pb-2 px-3 sm:px-4 mb-2 tracking-wider font-heading">
            <div className="flex items-center gap-3 flex-1">
              <span className="w-6 text-center">#</span>
              <span>Title</span>
            </div>
            <div className="hidden md:block w-[160px] pr-2">Album</div>
            <div className="flex justify-end pr-2">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          {tracks.length === 0 ? (
            <div className="py-10 text-center text-[#94A3B8] bg-[#0F111A]/60 border border-white/5 rounded-2xl">
              <Music className="w-10 h-10 mx-auto mb-2 text-[#8B5CF6]/50" />
              <p className="font-semibold text-white">This playlist is empty</p>
              <p className="text-xs text-[#94A3B8] mt-1">
                Add recommended tracks below or add any song from Search and Artist pages.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {tracks.map((track, idx) => {
                const isThisTrackPlaying = currentTrack?.id === track.id && isPlaying
                const isThisTrackSelected = currentTrack?.id === track.id
                const liked = isLiked(track.id)

                return (
                  <div
                    key={track.id}
                    onClick={() => {
                      if (isThisTrackSelected) {
                        toggleMobilePlayer()
                      } else {
                        playTrack(track, tracks)
                      }
                    }}
                    className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 rounded-xl hover:bg-[#161926] group cursor-pointer transition-colors ${
                      isThisTrackSelected ? 'bg-[#161926] border border-[#8B5CF6]/30' : 'border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-6 text-center text-sm font-medium flex items-center justify-center flex-shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            if (isThisTrackPlaying) togglePlay()
                            else playTrack(track, tracks)
                          }}
                          className="hidden md:group-hover:flex items-center justify-center text-[#A78BFA] cursor-pointer"
                        >
                          {isThisTrackPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </button>
                        <div className="md:group-hover:hidden flex items-center justify-center">
                          {isThisTrackPlaying ? (
                            <EqualizerBars size="sm" color="bg-[#8B5CF6]" />
                          ) : (
                            <span
                              className={`font-mono text-xs ${
                                isThisTrackSelected ? 'text-[#8B5CF6] font-bold' : 'text-[#94A3B8]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 border border-white/5">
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
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-semibold truncate ${isThisTrackSelected ? 'text-[#A78BFA]' : 'text-white'}`}>
                          {track.title}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openArtist(track.artist)
                          }}
                          className="text-xs text-[#94A3B8] truncate hover:underline hover:text-white block max-w-full text-left cursor-pointer"
                        >
                          {track.artist}
                        </button>
                      </div>
                    </div>

                    <div className="hidden md:block text-sm text-[#94A3B8] truncate max-w-[160px] pr-2">
                      {track.album}
                    </div>

                    <div className="flex items-center justify-end gap-1 sm:gap-1.5 text-xs text-[#94A3B8] flex-shrink-0">
                      {isCustom && tracks.length > 1 && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              reorderPlaylistTracks(selectedPlaylist.id, idx, idx - 1)
                            }}
                            disabled={idx === 0}
                            className="md:opacity-0 md:group-hover:opacity-100 disabled:opacity-20 p-1 rounded hover:bg-white/10 text-white/70 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              reorderPlaylistTracks(selectedPlaylist.id, idx, idx + 1)
                            }}
                            disabled={idx === tracks.length - 1}
                            className="md:opacity-0 md:group-hover:opacity-100 disabled:opacity-20 p-1 rounded hover:bg-white/10 text-white/70 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          playNext(track)
                        }}
                        className="md:opacity-0 md:group-hover:opacity-100 transition-all p-1.5 rounded-lg hover:bg-white/10 hover:text-[#A78BFA] cursor-pointer"
                        title="Play next"
                      >
                        <ListStart className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          addToQueue(track)
                        }}
                        className="md:opacity-0 md:group-hover:opacity-100 transition-all p-1.5 rounded-lg hover:bg-white/10 hover:text-[#A78BFA] cursor-pointer"
                        title="Add to queue"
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
                        title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'text-[#8B5CF6] fill-[#8B5CF6]' : 'hover:text-white'}`} />
                      </button>
                      {isCustom && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            removeTrackFromPlaylist(selectedPlaylist.id, track.id)
                          }}
                          className="md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                          title="Remove from playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="font-mono hidden sm:inline w-10 text-right">{formatDuration(track.duration)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Recommended Songs to Add */}
        {isCustom && recommendedAdditions.length > 0 && (
          <section className="space-y-3 pt-4 border-t border-white/10">
            <div>
              <h3 className="text-base font-bold text-white font-display">Recommended Additions</h3>
              <p className="text-xs text-[#94A3B8]">Quickly expand "{selectedPlaylist.name}" from your listening taste</p>
            </div>
            <div className="space-y-1.5">
              {recommendedAdditions.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => playTrack(rec, [rec])}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/5">
                      <ArtworkImage
                        src={rec.coverUrl}
                        title={rec.title}
                        artist={rec.artist}
                        album={rec.album}
                        alt={rec.title}
                        size="thumb"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">{rec.title}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{rec.artist}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      addTrackToPlaylist(selectedPlaylist.id, rec)
                      showToast(`Added "${rec.title}" to ${selectedPlaylist.name}`)
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/5 hover:bg-[#8B5CF6] border border-white/10 text-white text-xs font-semibold transition-all cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
