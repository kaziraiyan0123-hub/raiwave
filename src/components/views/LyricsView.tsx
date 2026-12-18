import React, { useEffect, useRef, useState } from 'react'
import { Music2, AlignLeft, Sparkles, RefreshCw, Search, Check, X } from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import type { LyricsSearchCandidate } from '../../services/lyricsService'
import { ArtworkImage } from '../ArtworkImage'

function formatDurationBadge(seconds: number): string {
  if (!seconds || !Number.isFinite(seconds)) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`
}

export const LyricsView: React.FC = () => {
  const {
    currentTrack,
    currentTime,
    seek,
    liveLyrics,
    isLyricsSynced,
    plainLyricsText,
    isLoadingLyrics,
    matchedLyricsMeta,
    refreshLyrics,
    searchManualLyrics,
    applyManualLyrics,
  } = usePlayer()
  const activeLineRef = useRef<HTMLParagraphElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [manualQuery, setManualQuery] = useState('')
  const [isSearchingManual, setIsSearchingManual] = useState(false)
  const [manualCandidates, setManualCandidates] = useState<LyricsSearchCandidate[]>([])
  const [manualSearchedOnce, setManualSearchedOnce] = useState(false)

  useEffect(() => {
    setIsSearchOpen(false)
    setManualCandidates([])
    setManualSearchedOnce(false)
    if (currentTrack) {
      setManualQuery(`${currentTrack.artist} ${currentTrack.title}`.trim())
    } else {
      setManualQuery('')
    }
  }, [currentTrack?.id])

  const handleManualSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!manualQuery.trim()) return
    setIsSearchingManual(true)
    setManualSearchedOnce(true)
    try {
      const results = await searchManualLyrics(manualQuery)
      setManualCandidates(results)
    } finally {
      setIsSearchingManual(false)
    }
  }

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
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-6 border-b border-white/10">
          <div className="flex items-center gap-4 min-w-0">
            <ArtworkImage
              src={currentTrack.coverUrl}
              title={currentTrack.title}
              artist={currentTrack.artist}
              album={currentTrack.album}
              alt={currentTrack.title}
              size="thumb"
              className="w-16 h-16 rounded-xl object-cover shadow-2xl border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-2xl font-black text-white font-heading truncate">{currentTrack.title}</h2>
              <p className="text-sm font-semibold text-[#94A3B8] truncate">{currentTrack.artist}</p>
              {matchedLyricsMeta && (matchedLyricsMeta.title || matchedLyricsMeta.artist) && (
                <p className="text-[11px] text-[#A78BFA]/85 truncate mt-0.5">
                  Matched: {matchedLyricsMeta.title} • {matchedLyricsMeta.artist}
                  {matchedLyricsMeta.album ? ` (${matchedLyricsMeta.album})` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                    <Sparkles className="w-3.5 h-3.5" /> Time-Synced
                  </>
                ) : (
                  <>
                    <AlignLeft className="w-3.5 h-3.5" /> Standard Lyrics
                  </>
                )}
              </span>
            )}

            <button
              type="button"
              data-testid="lyrics-refresh-btn"
              onClick={refreshLyrics}
              disabled={isLoadingLyrics}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/5 hover:bg-white/10 text-white/85 border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
              title="Re-fetch & verify lyrics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLyrics ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              data-testid="lyrics-manual-toggle-btn"
              onClick={() => setIsSearchOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                isSearchOpen
                  ? 'bg-[#8B5CF6]/20 text-white border-[#8B5CF6]/40'
                  : 'bg-white/5 hover:bg-white/10 text-white/85 border-white/10'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Fix / Search</span>
            </button>
          </div>
        </div>

        {/* Manual Lyrics Search & Override Panel */}
        {isSearchOpen && (
          <div
            data-testid="lyrics-manual-panel"
            className="bg-[#0F111A]/85 border border-white/10 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-white font-heading">
                Search verified lyrics manually (English, Bengali &amp; multilingual)
              </p>
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                aria-label="Close manual lyrics search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualSearch} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="lyrics-manual-query-input"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder="Type artist + song title (e.g. Tumihina Habib Wahid)"
                className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="submit"
                data-testid="lyrics-manual-submit-btn"
                disabled={isSearchingManual || !manualQuery.trim()}
                className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSearchingManual ? 'Searching...' : 'Find Lyrics'}
              </button>
            </form>

            {manualSearchedOnce && !isSearchingManual && manualCandidates.length === 0 && (
              <p className="text-xs text-[#94A3B8]">
                No verified lyrics matched that query on LRCLIB. Try simplifying the song title or artist name.
              </p>
            )}

            {manualCandidates.length > 0 && (
              <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-1 touch-pan-y">
                {manualCandidates.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      applyManualLyrics(cand)
                      setIsSearchOpen(false)
                    }}
                    className="w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-[#8B5CF6]/15 border border-white/5 hover:border-[#8B5CF6]/35 transition-all cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{cand.title}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">
                        {cand.artist}
                        {cand.album ? ` • ${cand.album}` : ''} • {formatDurationBadge(cand.duration)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white shrink-0">
                      <Check className="w-3 h-3 text-[#22D3EE]" />
                      {cand.isSynced ? 'Synced' : 'Plain'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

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
          <div className="py-20 text-center text-[#94A3B8] space-y-4">
            <Music2 className="w-12 h-12 mx-auto text-white/20" />
            <p className="text-xl font-bold text-white font-heading">No verified lyrics available</p>
            <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
              This track is instrumental or does not have an exact verified match yet. We never show placeholder or
              mismatched lyrics.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={refreshLyrics}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Retry Lookup
              </button>
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="px-4 py-2 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-xs font-bold text-white cursor-pointer"
              >
                Search Manually
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
