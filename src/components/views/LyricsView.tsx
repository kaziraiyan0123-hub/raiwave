import React, { useEffect, useRef } from 'react'
import { Music2, AlignLeft, Sparkles } from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'

export const LyricsView: React.FC = () => {
  const {
    currentTrack,
    currentTime,
    seek,
    liveLyrics,
    isLyricsSynced,
    plainLyricsText,
    isLoadingLyrics,
  } = usePlayer()
  const activeLineRef = useRef<HTMLParagraphElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const lyrics = liveLyrics && liveLyrics.length > 0 ? liveLyrics : currentTrack?.lyrics || []
  const isSyncedMode = isLyricsSynced && lyrics.length > 0

  let activeIndex = -1
  if (isSyncedMode) {
    for (let i = 0; i < lyrics.length; i++) {
      if (currentTime >= lyrics[i].time) {
        if (i === lyrics.length - 1 || currentTime < lyrics[i + 1].time) {
          activeIndex = i
          break
        }
      }
    }
  }

  useEffect(() => {
    if (isSyncedMode && activeLineRef.current && containerRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [activeIndex, isSyncedMode])

  if (!currentTrack) {
    return (
      <div className="w-full min-h-full px-6 py-24 text-center text-[#94A3B8]">
        <Music2 className="w-12 h-12 mx-auto text-[#8B5CF6]/50 mb-4" />
        <h2 className="text-xl font-bold text-white font-heading">No track playing</h2>
        <p className="text-sm mt-1">Start playing any song to view synchronized or standard lyrics.</p>
      </div>
    )
  }

  const plainLines = plainLyricsText
    ? plainLyricsText
        .split(/\r?\n/)
        .map((line) => line.trimEnd())
        .filter((line, i, arr) => line !== '' || (i > 0 && arr[i - 1] !== ''))
    : []

  return (
    <div
      ref={containerRef}
      className="w-full min-h-full px-4 sm:px-8 py-10 sm:py-16 relative transition-colors duration-700 touch-pan-y"
      style={{
        background: `linear-gradient(180deg, ${currentTrack.color || '#181429'} 0%, #08090F 90%)`,
      }}
    >
      <div className="max-w-2xl mx-auto space-y-6 pb-44 md:pb-28">
        {/* Track info banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-10 pb-6 border-b border-white/10">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-16 h-16 rounded-xl object-cover shadow-2xl border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-2xl font-black text-white font-heading truncate">{currentTrack.title}</h2>
              <p className="text-sm font-semibold text-[#94A3B8] truncate">{currentTrack.artist}</p>
            </div>
          </div>

          {!isLoadingLyrics && (isSyncedMode || plainLines.length > 0) && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                isSyncedMode
                  ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30'
                  : 'bg-white/5 text-[#CBD5E1] border-white/10'
              }`}
            >
              {isSyncedMode ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" /> Time-Synced • Tap line to seek
                </>
              ) : (
                <>
                  <AlignLeft className="w-3.5 h-3.5" /> Standard Lyrics (Unsynced)
                </>
              )}
            </span>
          )}
        </div>

        {/* Lyrics Display */}
        {isLoadingLyrics ? (
          <div className="py-24 text-center text-[#94A3B8] space-y-3">
            <Music2 className="w-12 h-12 mx-auto text-[#8B5CF6] animate-pulse" />
            <p className="text-xl font-bold text-white font-heading">Fetching verified lyrics...</p>
            <p className="text-xs text-[#94A3B8]">Querying LRCLIB catalog for exact artist & title match</p>
          </div>
        ) : isSyncedMode ? (
          <div className="space-y-4">
            {lyrics.map((line, idx) => {
              const isActive = idx === activeIndex
              const isPast = idx < activeIndex

              return (
                <p
                  key={`${line.time}-${idx}`}
                  ref={isActive ? activeLineRef : null}
                  onClick={() => seek(line.time)}
                  className={`text-2xl sm:text-3xl font-extrabold cursor-pointer transition-all duration-300 font-heading leading-snug ${
                    isActive
                      ? 'text-[#A78BFA] scale-[1.02] origin-left drop-shadow-[0_0_22px_rgba(139,92,246,0.5)]'
                      : isPast
                        ? 'text-white/45 hover:text-white/75'
                        : 'text-white/25 hover:text-white/65'
                  }`}
                >
                  {line.text}
                </p>
              )
            })}
          </div>
        ) : plainLines.length > 0 ? (
          <div className="space-y-2.5 bg-[#0F111A]/60 border border-white/10 rounded-2xl p-5 sm:p-7">
            {plainLines.map((line, idx) =>
              line === '' ? (
                <div key={idx} className="h-3" />
              ) : (
                <p key={idx} className="text-lg sm:text-xl font-semibold text-white/90 leading-relaxed font-heading">
                  {line}
                </p>
              )
            )}
          </div>
        ) : (
          <div className="py-24 text-center text-[#94A3B8] space-y-3">
            <Music2 className="w-12 h-12 mx-auto text-white/20" />
            <p className="text-xl font-bold text-white font-heading">No verified lyrics available</p>
            <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
              This track is instrumental or does not yet have verified lyrics published on LRCLIB.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
