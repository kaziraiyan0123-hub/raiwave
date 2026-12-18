import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronDown,
  Heart,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Repeat1,
  Mic2,
  ListMusic,
  Share2,
  ArrowDownToLine,
  CheckCircle2,
  Sparkles,
  Activity,
  Sliders,
  RefreshCw,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { SoundControlsModal } from '../SoundControlsModal'
import { ArtworkImage } from '../ArtworkImage'

export const MobileFullPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    currentTime,
    duration,
    seek,
    nextTrack,
    prevTrack,
    repeatMode,
    toggleRepeat,
    isShuffle,
    toggleShuffle,
    isLiked,
    toggleLike,
    isMobilePlayerOpen,
    setIsMobilePlayerOpen,
    toggleMobilePlayer,
    navigateTo,
    openArtist,
    liveLyrics,
    isLyricsSynced,
    plainLyricsText,
    isLoadingLyrics,
    refreshLyrics,
    saveOffline,
    cancelDownload,
    downloadStates,
    isOffline,
    isTrackDownloadable,
    dynamicTheme,
    openDedicatedVisualizer,
    sleepTimerRemainingSec,
  } = usePlayer()

  const [showInlineLyrics, setShowInlineLyrics] = useState(false)
  const [showSoundModal, setShowSoundModal] = useState(false)
  const lyricsContainerRef = useRef<HTMLDivElement | null>(null)
  const activeLyricRef = useRef<HTMLParagraphElement | null>(null)

  const isSyncedMode = isLyricsSynced && liveLyrics && liveLyrics.length > 0

  let activeLyricIndex = -1
  if (isSyncedMode) {
    for (let i = 0; i < liveLyrics.length; i++) {
      if (currentTime >= liveLyrics[i].time) {
        if (i === liveLyrics.length - 1 || currentTime < liveLyrics[i + 1].time) {
          activeLyricIndex = i
          break
        }
      }
    }
  }

  useEffect(() => {
    if (showInlineLyrics && isSyncedMode && activeLyricRef.current && lyricsContainerRef.current) {
      activeLyricRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [activeLyricIndex, showInlineLyrics, isSyncedMode])

  if (!currentTrack || !isMobilePlayerOpen) return null

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0
  const liked = isLiked(currentTrack.id)
  const downloaded = isOffline(currentTrack.id)

  return (
    <div className="fixed inset-0 z-50 bg-[#08090F] select-none overflow-y-auto no-scrollbar touch-pan-y overscroll-contain transition-transform duration-300">
      <div className="w-full max-w-md mx-auto min-h-full flex flex-col justify-between p-6 relative">
        {/* Dynamic Ambient Glow Background */}
        <div
          className="absolute -top-32 left-1/2 -translate-x-1/2 w-[420px] h-[420px] rounded-full opacity-35 blur-[120px] pointer-events-none transition-all duration-1000"
          style={{ backgroundColor: dynamicTheme.primary }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#08090F]/75 to-[#08090F] pointer-events-none" />

        {/* Top Header */}
        <div className="w-full flex items-center justify-between z-10 pt-2">
          <button
            data-testid="close-full-player"
            onClick={toggleMobilePlayer}
            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/80 hover:text-white active:scale-95 transition-all cursor-pointer"
            title="Minimize Player"
          >
            <ChevronDown className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center">
            <span
              className="text-[10px] font-bold uppercase tracking-widest font-heading flex items-center gap-1"
              style={{ color: dynamicTheme.secondary }}
            >
              <Sparkles className="w-3 h-3" style={{ color: dynamicTheme.primary }} />
              <span>NOW PLAYING</span>
            </span>
            <span className="text-xs font-semibold text-white/90 truncate max-w-[200px]">
              {currentTrack.album || 'Universal Stream'}
            </span>
          </div>

          <button
            onClick={() => {
              const st = downloadStates[currentTrack.id]
              if (st?.status === 'downloading') {
                cancelDownload(currentTrack.id)
              } else {
                saveOffline(currentTrack)
              }
            }}
            className={`w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
              !isTrackDownloadable(currentTrack).downloadable && !downloaded
                ? 'text-white/35'
                : 'text-white/80 hover:text-white'
            }`}
            title={
              downloaded
                ? 'Downloaded Offline (Verified)'
                : downloadStates[currentTrack.id]?.status === 'downloading'
                  ? `Downloading ${downloadStates[currentTrack.id].progress}% (Tap to cancel)`
                  : isTrackDownloadable(currentTrack).reason || 'Download Song Offline'
            }
          >
            {downloaded ? (
              <CheckCircle2 className="w-5 h-5" style={{ color: dynamicTheme.primary }} />
            ) : downloadStates[currentTrack.id]?.status === 'downloading' ? (
              <span className="text-[10px] font-bold text-purple-300 font-mono">
                {downloadStates[currentTrack.id].progress}%
              </span>
            ) : (
              <ArrowDownToLine className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Centerpiece: Artwork OR Lyrics */}
        <div className="relative flex flex-col items-center justify-center my-auto py-4 z-10 min-h-[340px]">
          {!showInlineLyrics ? (
            <>
              <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center my-2">
                <div
                  className="w-full h-full rounded-[28px] sm:rounded-[32px] overflow-hidden border border-white/10 relative group transition-all duration-500"
                  style={{
                    boxShadow: isPlaying
                      ? `0 20px 50px -10px rgba(0,0,0,0.85), 0 0 40px ${dynamicTheme.accentGlow}`
                      : '0 20px 50px -10px rgba(0,0,0,0.85)',
                  }}
                >
                  <ArtworkImage
                    src={currentTrack.coverUrl}
                    title={currentTrack.title}
                    artist={currentTrack.artist}
                    album={currentTrack.album}
                    alt={currentTrack.title}
                    size="hero"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-[28px] sm:rounded-[32px] pointer-events-none" />
                </div>
              </div>

              <div className="flex items-center justify-between w-full max-w-sm mt-6 px-4">
                <div className="flex flex-col min-w-0 pr-3">
                  <h2 className="text-xl sm:text-2xl font-black text-white truncate font-heading tracking-tight text-left">
                    {currentTrack.title}
                  </h2>
                  <p
                    onClick={() => {
                      setIsMobilePlayerOpen(false)
                      openArtist(currentTrack.artist)
                    }}
                    className="text-sm font-semibold text-white/60 truncate mt-0.5 text-left hover:text-white hover:underline cursor-pointer"
                  >
                    {currentTrack.artist}
                  </p>
                </div>

                <button
                  onClick={() => toggleLike(currentTrack.id, currentTrack)}
                  className="w-11 h-11 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center shadow-lg active:scale-90 transition-transform flex-shrink-0 cursor-pointer"
                  title={liked ? 'Unlike' : 'Like song'}
                >
                  <Heart
                    className="w-5 h-5 transition-colors"
                    style={liked ? { color: dynamicTheme.primary, fill: dynamicTheme.primary } : { color: '#94A3B8' }}
                  />
                </button>
              </div>
            </>
          ) : (
            <div
              ref={lyricsContainerRef}
              className="w-full max-w-sm h-80 overflow-y-auto no-scrollbar touch-pan-y overscroll-contain space-y-3 text-center px-4 py-5 rounded-3xl bg-[#0F111A]/85 backdrop-blur-xl border border-white/10"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 mb-3">
                <span className="text-[11px] font-bold text-[#A78BFA] font-heading flex items-center gap-1.5">
                  <Mic2 className="w-3.5 h-3.5" />
                  <span>{isSyncedMode ? 'SYNCED LYRICS' : 'LYRICS SHEET'}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={refreshLyrics}
                    disabled={isLoadingLyrics}
                    className="text-[11px] text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Refresh lyrics"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingLyrics ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobilePlayerOpen(false)
                      navigateTo('lyrics')
                    }}
                    className="text-[11px] text-[#A78BFA] hover:text-white cursor-pointer font-semibold"
                  >
                    Fix / Full
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInlineLyrics(false)}
                    className="text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    Art
                  </button>
                </div>
              </div>

              {isLoadingLyrics ? (
                <div className="py-20 text-xs text-[#94A3B8] animate-pulse">
                  Searching LRCLIB for verified lyrics...
                </div>
              ) : isSyncedMode ? (
                liveLyrics.map((line, idx) => {
                  const isActive = idx === activeLyricIndex
                  const isPast = idx < activeLyricIndex
                  return (
                    <p
                      key={`${line.time}-${idx}`}
                      ref={isActive ? activeLyricRef : null}
                      onClick={() => seek(line.time)}
                      className={`text-lg font-extrabold cursor-pointer transition-all duration-300 font-heading ${
                        isActive
                          ? 'text-[#A78BFA] scale-105 drop-shadow-[0_0_15px_rgba(139,92,246,0.55)] font-black py-1'
                          : isPast
                            ? 'text-white/45 hover:text-white/75'
                            : 'text-white/25 hover:text-white/60'
                      }`}
                    >
                      {line.text}
                    </p>
                  )
                })
              ) : plainLyricsText ? (
                <div className="space-y-2 text-left px-1">
                  {plainLyricsText.split(/\r?\n/).map((line, idx) => (
                    <p key={idx} className="text-sm font-medium text-white/85 leading-relaxed">
                      {line || '\u00A0'}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="py-20 text-xs text-[#94A3B8]">
                  No lyrics published for this track on LRCLIB.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scrubber & Audio Controls */}
        <div className="flex flex-col gap-5 z-10 pb-2 w-full max-w-sm mx-auto">
          <div className="w-full flex items-center gap-3 px-2">
            <span className="text-[11px] font-mono text-[#94A3B8] w-9 text-right">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex-1 h-3 flex items-center group slider-container">
              <div className="absolute inset-x-0 h-1.5 bg-[#181B27] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${progressPercent}%`,
                    background: `linear-gradient(90deg, ${dynamicTheme.secondary} 0%, ${dynamicTheme.primary} 100%)`,
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={1}
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[11px] font-mono text-[#94A3B8] w-9">
              {formatTime(duration)}
            </span>
          </div>

          {/* Action Controls */}
          <div className="flex items-center justify-between px-4">
            <button
              onClick={toggleShuffle}
              className="p-2 transition-colors active:scale-90 cursor-pointer"
              style={isShuffle ? { color: dynamicTheme.primary } : { color: '#94A3B8' }}
              title="Shuffle"
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              onClick={prevTrack}
              className="p-2 text-white hover:text-white/80 active:scale-90 transition-all cursor-pointer"
              title="Previous track"
            >
              <SkipBack className="w-7 h-7 fill-white" />
            </button>

            <button
              onClick={togglePlay}
              className="w-16 h-16 rounded-full text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all z-10 border cursor-pointer"
              style={{
                background: `linear-gradient(135deg, ${dynamicTheme.primary} 0%, ${dynamicTheme.secondary} 100%)`,
                boxShadow: `0 0 30px ${dynamicTheme.accentGlow}`,
                borderColor: dynamicTheme.borderColor,
              }}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-white" />
              ) : (
                <Play className="w-7 h-7 fill-white ml-1" />
              )}
            </button>

            <button
              onClick={nextTrack}
              className="p-2 text-white hover:text-white/80 active:scale-90 transition-all cursor-pointer"
              title="Next track"
            >
              <SkipForward className="w-7 h-7 fill-white" />
            </button>

            <button
              onClick={toggleRepeat}
              className="p-2 transition-colors active:scale-90 cursor-pointer"
              style={repeatMode !== 'off' ? { color: dynamicTheme.primary } : { color: '#94A3B8' }}
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
            </button>
          </div>

          {/* Footer shortcuts */}
          <div className="flex items-center justify-between gap-1 pt-2 border-t border-white/5 text-[#94A3B8]">
            <button
              onClick={() => setShowInlineLyrics((prev) => !prev)}
              className={`flex items-center gap-1 text-[11px] whitespace-nowrap transition-colors py-1.5 px-2.5 rounded-full cursor-pointer ${
                showInlineLyrics ? 'bg-purple-500/20 text-[#A78BFA] font-bold' : 'hover:text-white'
              }`}
            >
              <Mic2 className="w-3.5 h-3.5 text-[#8B5CF6] flex-shrink-0" />
              <span>{showInlineLyrics ? 'Art' : 'Lyrics'}</span>
            </button>

            <button
              onClick={() => {
                toggleMobilePlayer()
                navigateTo('queue')
              }}
              className="flex items-center gap-1 text-[11px] whitespace-nowrap hover:text-white transition-colors py-1.5 px-2.5 rounded-full cursor-pointer"
            >
              <ListMusic className="w-3.5 h-3.5 text-[#06B6D4] flex-shrink-0" />
              <span>Queue</span>
            </button>

            <button
              onClick={() => setShowSoundModal(true)}
              className={`flex items-center gap-1 text-[11px] whitespace-nowrap transition-colors py-1.5 px-2.5 rounded-full cursor-pointer ${
                sleepTimerRemainingSec !== null
                  ? 'bg-[#06B6D4]/20 text-[#67E8F9] font-semibold border border-[#06B6D4]/30'
                  : 'hover:text-white'
              }`}
              title="Equalizer & Sleep Timer"
            >
              <Sliders className="w-3.5 h-3.5 text-[#A78BFA] flex-shrink-0" />
              <span>{sleepTimerRemainingSec !== null ? 'EQ • Timer' : 'EQ'}</span>
            </button>

            <button
              onClick={() => openDedicatedVisualizer()}
              className="flex items-center gap-1 text-[11px] whitespace-nowrap text-purple-300 hover:text-white transition-colors py-1.5 px-2 rounded-full cursor-pointer bg-purple-500/15 border border-purple-500/30 active:scale-95"
              title="Open Immersive Visualizer"
            >
              <Activity className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
              <span className="font-semibold">Wave</span>
            </button>

            <button
              onClick={() => {
                if (navigator.share) {
                  navigator
                    .share({
                      title: currentTrack.title,
                      text: `Listening to ${currentTrack.title} on RAIWAVE`,
                      url: window.location.href,
                    })
                    .catch(() => {})
                }
              }}
              className="flex items-center gap-1 text-[11px] whitespace-nowrap hover:text-white transition-colors p-1.5 rounded-full cursor-pointer"
              title="Share"
            >
              <Share2 className="w-3.5 h-3.5 flex-shrink-0" />
            </button>
          </div>
        </div>
      </div>

      <SoundControlsModal isOpen={showSoundModal} onClose={() => setShowSoundModal(false)} />
    </div>
  )
}
