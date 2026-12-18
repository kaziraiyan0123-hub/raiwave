import React from 'react'
import {
  Compass,
  Flame,
  Radio,
  Zap,
  Moon,
  Headphones,
  HeartHandshake,
  Dumbbell,
  Play,
  Sparkles,
  Heart,
  ArrowDownToLine,
  CheckCircle2,
  Pause,
} from 'lucide-react'
import { usePlayer } from '../../context/PlayerContext'
import { GENRE_CATEGORIES, SAMPLE_TRACKS } from '../../data/musicData'
import { ArtworkImage } from '../ArtworkImage'

export const ExploreView: React.FC = () => {
  const {
    playTrack,
    setSearchQuery,
    navigateTo,
    playMoodStation,
    realtimeTopTracks,
    openDownloadableTracks,
    downloadStates,
    isOffline,
    saveOffline,
    pauseDownload,
    resumeDownload,
  } = usePlayer()

  const trendingList = realtimeTopTracks.length > 0 ? realtimeTopTracks.slice(0, 8) : SAMPLE_TRACKS.slice(0, 6)

  const MOOD_COLLECTIONS = [
    {
      title: 'Midnight Drive',
      subtitle: 'Atmospheric synths and nighttime basslines',
      icon: Moon,
      gradient: 'from-violet-700 via-indigo-950 to-[#08090F]',
      tag: 'Synthwave',
      vibeColor: '#8B5CF6',
    },
    {
      title: 'Energy Boost',
      subtitle: 'High-octane anthems to supercharge your day',
      icon: Zap,
      gradient: 'from-amber-500/80 via-rose-800 to-[#08090F]',
      tag: 'Pop',
      vibeColor: '#F59E0B',
    },
    {
      title: 'Deep Focus & Lofi',
      subtitle: 'Mellow beats for studying and late-night work',
      icon: Headphones,
      gradient: 'from-cyan-600/80 via-slate-900 to-[#08090F]',
      tag: 'Lo-Fi',
      vibeColor: '#06B6D4',
    },
    {
      title: 'Workout & Power',
      subtitle: 'Heavy beats and pulse-pounding rhythms',
      icon: Dumbbell,
      gradient: 'from-red-600/80 via-purple-950 to-[#08090F]',
      tag: 'Hip-Hop',
      vibeColor: '#EF4444',
    },
    {
      title: 'Bangla Acoustic',
      subtitle: 'Soulful Bengali melodies and timeless band tracks',
      icon: HeartHandshake,
      gradient: 'from-purple-700 via-slate-900 to-[#08090F]',
      tag: 'Bangla',
      vibeColor: '#A78BFA',
    },
    {
      title: 'Live Frequencies',
      subtitle: 'Stadium anthems, indie rock, and guitar riffs',
      icon: Radio,
      gradient: 'from-teal-600/80 via-cyan-950 to-[#08090F]',
      tag: 'Rock',
      vibeColor: '#14B8A6',
    },
    {
      title: 'Romantic & Soul',
      subtitle: 'Intimate melodies and heartfelt serenades',
      icon: Heart,
      gradient: 'from-rose-600/80 via-pink-950 to-[#08090F]',
      tag: 'Romantic',
      vibeColor: '#EC4899',
    },
    {
      title: 'Chill & Unwind',
      subtitle: 'Calm soundscapes and acoustic warmth',
      icon: Sparkles,
      gradient: 'from-sky-600/80 via-blue-950 to-[#08090F]',
      tag: 'Acoustic',
      vibeColor: '#0EA5E9',
    },
  ]

  const handleLaunchMood = (mood: (typeof MOOD_COLLECTIONS)[0], e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    playMoodStation(mood.title, mood.tag)
  }

  const handleExploreTag = (tag: string) => {
    setSearchQuery(tag)
    navigateTo('search')
  }

  return (
    <div className="p-4 sm:p-6 space-y-8 select-none pb-44 md:pb-24 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#A78BFA] font-heading">
          <Compass className="w-4 h-4" />
          <span>EXPLORE FREQUENCIES</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white font-heading tracking-tight">
          Browse Music & Moods
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Discover live mood stations, multilingual scenes, and genres tailored to your listening rhythm.
        </p>
      </div>

      {/* Moods & Vibes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#8B5CF6]" />
            <h2 className="text-xl font-bold text-white font-heading tracking-tight">
              Mood Stations
            </h2>
          </div>
          <span className="text-xs text-[#94A3B8]">Tap play to launch station</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MOOD_COLLECTIONS.map((mood) => {
            const Icon = mood.icon
            return (
              <div
                key={mood.title}
                onClick={() => handleLaunchMood(mood)}
                className={`p-5 rounded-3xl bg-gradient-to-br ${mood.gradient} cursor-pointer shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 relative overflow-hidden group border border-white/10 flex flex-col justify-between h-40`}
              >
                <div className="relative z-10 flex items-center justify-between">
                  <span className="p-2.5 rounded-2xl bg-black/40 backdrop-blur-md text-white border border-white/10 shadow-sm">
                    <Icon className="w-5 h-5" />
                  </span>

                  <button
                    onClick={(e) => handleLaunchMood(mood, e)}
                    className="w-10 h-10 rounded-full bg-[#8B5CF6] text-white flex items-center justify-center shadow-lg shadow-black/50 hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                    title={`Play ${mood.title} station`}
                  >
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </button>
                </div>

                <div className="relative z-10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A78BFA] font-mono">
                    {mood.tag} Frequency
                  </span>
                  <h3 className="text-lg font-black text-white font-heading truncate">{mood.title}</h3>
                  <p className="text-xs text-white/80 line-clamp-1 mt-0.5">{mood.subtitle}</p>
                </div>

                <div
                  className="absolute -bottom-8 -right-8 w-28 h-28 rounded-full blur-2xl pointer-events-none opacity-40 group-hover:opacity-70 transition-opacity"
                  style={{ backgroundColor: mood.vibeColor }}
                />
              </div>
            )
          })}
        </div>
      </section>

      {/* Genres Grid */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white font-heading tracking-tight">Explore by Genre</h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {GENRE_CATEGORIES.map((genre) => (
            <div
              key={genre.id}
              onClick={() => handleExploreTag(genre.name)}
              className="p-5 rounded-2xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 hover:border-[#8B5CF6]/30 cursor-pointer transition-all duration-200 group flex flex-col justify-between h-32 relative overflow-hidden shadow-md"
            >
              <div
                className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor]"
                style={{ backgroundColor: genre.color, color: genre.color }}
              />

              <div className="relative z-10">
                <h4 className="text-base font-bold text-white font-heading group-hover:text-[#A78BFA] transition-colors">
                  {genre.name}
                </h4>
                <span className="text-[11px] text-[#94A3B8]">Browse live hits</span>
              </div>

              <div
                className="absolute -right-4 -bottom-4 w-16 h-16 rounded-full opacity-20 blur-lg pointer-events-none group-hover:opacity-40 transition-opacity"
                style={{ backgroundColor: genre.color }}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Live Trending Quick Play */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white font-heading tracking-tight">
            {realtimeTopTracks.length > 0 ? 'Live Trending Right Now' : 'Featured Quick Picks'}
          </h2>
          <span className="text-xs text-[#94A3B8]">
            {realtimeTopTracks.length > 0 ? 'Updated from live chart feeds' : 'Offline catalog'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {trendingList.map((track) => (
            <div
              key={track.id}
              onClick={() => playTrack(track, trendingList)}
              className="flex items-center gap-3 p-3 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer transition-all group"
            >
              <ArtworkImage
                src={track.coverUrl}
                title={track.title}
                artist={track.artist}
                album={track.album}
                alt={track.title}
                size="thumb"
                className="w-12 h-12 rounded-xl object-cover shadow shrink-0"
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs sm:text-sm font-semibold text-white font-heading truncate group-hover:text-[#A78BFA] transition-colors">
                  {track.title}
                </span>
                <span className="text-[11px] text-[#94A3B8] truncate">{track.artist}</span>
              </div>
              <span className="text-[10px] font-bold text-[#A78BFA] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#8B5CF6]/10 border border-[#8B5CF6]/20">
                {track.genre}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Free Download & Offline-Ready Releases */}
      {openDownloadableTracks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white font-display flex items-center gap-2">
              <ArrowDownToLine className="w-5 h-5 text-[#06B6D4]" />
              <span>Free Offline-Ready Releases</span>
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('library')}
              className="text-xs font-semibold text-[#A78BFA] hover:underline cursor-pointer"
            >
              Download Manager &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {openDownloadableTracks.slice(0, 6).map((track) => {
              const downloaded = isOffline(track.id)
              const st = downloadStates[track.id]
              const busy = st?.status === 'downloading' || st?.status === 'verifying'
              const paused = st?.status === 'paused'

              return (
                <div
                  key={track.id}
                  onClick={() => playTrack(track, openDownloadableTracks)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer transition-all group"
                >
                  <ArtworkImage
                    src={track.coverUrl}
                    title={track.title}
                    artist={track.artist}
                    album={track.album}
                    alt={track.title}
                    size="thumb"
                    className="w-12 h-12 rounded-xl object-cover shadow shrink-0"
                  />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-xs sm:text-sm font-semibold text-white font-heading truncate group-hover:text-[#A78BFA] transition-colors">
                      {track.title}
                    </span>
                    <span className="text-[11px] text-[#94A3B8] truncate">{track.artist}</span>
                  </div>
                  {downloaded ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : busy ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        pauseDownload(track.id)
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded-full bg-purple-600/25 text-purple-200 text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      <Pause className="w-3 h-3" />
                      <span>{st?.progress || 0}%</span>
                    </button>
                  ) : paused ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        resumeDownload(track)
                      }}
                      className="px-2 py-1 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      Resume
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        saveOffline(track)
                      }}
                      title="Download for offline playback"
                      className="p-2 rounded-xl bg-white/5 hover:bg-purple-600 text-white/75 hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <ArrowDownToLine className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
