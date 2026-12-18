import React, { useEffect, useState } from 'react'
import {
  ArrowDownToLine,
  Pause,
  Play,
  RotateCcw,
  X,
  Trash2,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import {
  offlineService,
  formatBytes,
  type PersistedDownloadJob,
  type OfflineVaultItem,
} from '../services/offlineService'
import { ArtworkImage } from './ArtworkImage'

interface DownloadManagerPanelProps {
  vaultItems: OfflineVaultItem[]
}

export const DownloadManagerPanel: React.FC<DownloadManagerPanelProps> = ({ vaultItems }) => {
  const {
    downloadStates,
    openDownloadableTracks,
    isLoadingOpenTracks,
    refreshOpenTracks,
    saveOffline,
    pauseDownload,
    resumeDownload,
    retryDownload,
    cancelDownload,
    clearDownloadJobs,
    removeOffline,
    playTrack,
    isOffline,
  } = usePlayer()

  const [savedJobs, setSavedJobs] = useState<PersistedDownloadJob[]>(() =>
    offlineService.getDownloadJobs()
  )
  const [storageInfo, setStorageInfo] = useState<{
    downloadedCount: number
    totalVaultBytes: number
    quotaBytes?: number
    usageBytes?: number
  }>({
    downloadedCount: vaultItems.length,
    totalVaultBytes: vaultItems.reduce((s, i) => s + (i.sizeBytes || 0), 0),
  })

  useEffect(() => {
    setSavedJobs(offlineService.getDownloadJobs())
    offlineService.getStorageStats().then(setStorageInfo)
  }, [downloadStates, vaultItems])

  // Build active + paused/failed job entries from both live states & persisted jobs
  const jobMap = new Map<
    string,
    {
      trackId: string
      title: string
      artist: string
      coverUrl: string
      progress: number
      downloadedBytes?: number
      totalBytes?: number
      speedBytesPerSec?: number
      status: string
      error?: string
      jobTrack?: PersistedDownloadJob['track']
    }
  >()

  for (const job of savedJobs) {
    jobMap.set(job.track.id, {
      trackId: job.track.id,
      title: job.track.title,
      artist: job.track.artist,
      coverUrl: job.track.coverUrl,
      progress: job.progress,
      downloadedBytes: job.downloadedBytes,
      totalBytes: job.totalBytes,
      status: job.status,
      error: job.error,
      jobTrack: job.track,
    })
  }

  for (const [trackId, st] of Object.entries(downloadStates)) {
    if (st.status === 'idle' || st.status === 'downloaded') continue
    const existing = jobMap.get(trackId)
    jobMap.set(trackId, {
      trackId,
      title: st.trackTitle || existing?.title || trackId,
      artist: st.trackArtist || existing?.artist || 'Audio Track',
      coverUrl: st.trackCoverUrl || existing?.coverUrl || '',
      progress: st.progress || existing?.progress || 0,
      downloadedBytes: st.downloadedBytes ?? existing?.downloadedBytes,
      totalBytes: st.totalBytes ?? existing?.totalBytes,
      speedBytesPerSec: st.speedBytesPerSec,
      status: st.status,
      error: st.error ?? existing?.error,
      jobTrack: existing?.jobTrack,
    })
  }

  const transferJobs = Array.from(jobMap.values())

  return (
    <div className="space-y-4">
      {/* Storage Summary Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0F111A] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-white font-display">
              {storageInfo.downloadedCount} Verified Offline{' '}
              {storageInfo.downloadedCount === 1 ? 'Track' : 'Tracks'}
            </p>
            <p className="text-[11px] text-[#94A3B8]">
              Storage used:{' '}
              <span className="text-cyan-300 font-mono">
                {formatBytes(storageInfo.totalVaultBytes)}
              </span>
              {storageInfo.quotaBytes && storageInfo.usageBytes !== undefined
                ? ` • ${formatBytes(Math.max(0, storageInfo.quotaBytes - storageInfo.usageBytes))} free`
                : ' • Persistent Device Storage'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {transferJobs.length > 0 && (
            <button
              type="button"
              onClick={clearDownloadJobs}
              className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
            >
              Clear Finished/Failed
            </button>
          )}
        </div>
      </div>

      {/* Active / Paused / Failed Downloads Queue */}
      {transferJobs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
            Transfer Queue ({transferJobs.length})
          </h3>
          <div className="space-y-2">
            {transferJobs.map((job) => {
              const isDownloading = job.status === 'downloading'
              const isVerifying = job.status === 'verifying'
              const isPaused = job.status === 'paused'
              const isFailed = job.status === 'failed' || job.status === 'cancelled' || job.status === 'unsupported'
              const matchingTrack =
                job.jobTrack || openDownloadableTracks.find((t) => t.id === job.trackId)

              return (
                <div
                  key={job.trackId}
                  className="p-3 rounded-xl bg-[#0F111A] border border-white/10 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <ArtworkImage
                        src={job.coverUrl}
                        title={job.title}
                        artist={job.artist}
                        alt={job.title}
                        size="thumb"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {job.title}
                        </p>
                        <p className="text-[11px] text-[#94A3B8] truncate">
                          {job.artist} •{' '}
                          {isVerifying
                            ? 'Verifying audio file...'
                            : isDownloading
                            ? `${job.progress}%${
                                job.speedBytesPerSec ? ` • ${formatBytes(job.speedBytesPerSec)}/s` : ''
                              }${
                                job.downloadedBytes
                                  ? ` (${formatBytes(job.downloadedBytes)}${
                                      job.totalBytes ? ` / ${formatBytes(job.totalBytes)}` : ''
                                    })`
                                  : ''
                              }`
                            : isPaused
                            ? `Paused at ${job.progress}%`
                            : job.error || job.status}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDownloading && (
                        <>
                          <button
                            type="button"
                            onClick={() => pauseDownload(job.trackId)}
                            title="Pause download"
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-purple-500/25 text-white cursor-pointer"
                          >
                            <Pause className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelDownload(job.trackId)}
                            title="Cancel download"
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-red-500/25 text-white/80 hover:text-red-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {isVerifying && (
                        <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                      )}

                      {isPaused && matchingTrack && (
                        <>
                          <button
                            type="button"
                            onClick={() => resumeDownload(matchingTrack)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Resume</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelDownload(job.trackId)}
                            title="Cancel"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/60 hover:text-red-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {isFailed && matchingTrack && job.status !== 'unsupported' && (
                        <button
                          type="button"
                          onClick={() => retryDownload(matchingTrack)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      )}

                      {job.status === 'unsupported' && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25">
                          <AlertCircle className="w-3 h-3" />
                          Stream Only
                        </span>
                      )}
                    </div>
                  </div>

                  {(isDownloading || isPaused || isVerifying) && (
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isPaused ? 'bg-amber-400' : 'bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4]'
                        }`}
                        style={{ width: `${Math.max(3, Math.min(100, job.progress))}%` }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Legitimate Free-Download Open Releases Shelf */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-white font-display truncate">
              Open-License Free Downloads (Offline-Ready)
            </h3>
            <p className="text-[11px] text-[#94A3B8] truncate">
              Verified artist-authorized tracks that download directly to your device for internet-free playback.
            </p>
          </div>
          <button
            type="button"
            onClick={() => refreshOpenTracks('fresh')}
            disabled={isLoadingOpenTracks}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white/80 hover:text-white shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoadingOpenTracks ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {isLoadingOpenTracks && openDownloadableTracks.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0F111A]/60 border border-white/5 text-xs text-[#94A3B8] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
            <span>Loading downloadable open releases...</span>
          </div>
        ) : openDownloadableTracks.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0F111A]/60 border border-white/5 text-xs text-[#94A3B8]">
            Connect to the internet to browse open-licensed downloadable tracks, or play any downloaded file above offline.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {openDownloadableTracks.slice(0, 9).map((track) => {
              const saved = isOffline(track.id)
              const st = downloadStates[track.id]
              const isBusy = st?.status === 'downloading' || st?.status === 'verifying'
              const isPaused = st?.status === 'paused'

              return (
                <div
                  key={track.id}
                  onClick={() => playTrack(track, openDownloadableTracks)}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0F111A] hover:bg-[#161926] border border-white/5 cursor-pointer group transition-all"
                >
                  <ArtworkImage
                    src={track.coverUrl}
                    title={track.title}
                    artist={track.artist}
                    album={track.album}
                    alt={track.title}
                    size="thumb"
                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#A78BFA] transition-colors">
                      {track.title}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate">
                      {track.artist} • {track.genre}
                    </p>
                  </div>

                  {saved ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400"
                        aria-label="Downloaded and verified"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeOffline(track.id)
                        }}
                        title="Remove download"
                        className="p-1.5 rounded-lg text-white/45 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : isBusy ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        pauseDownload(track.id)
                      }}
                      title={`Downloading ${st?.progress || 0}% — Tap to pause`}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-600/25 border border-purple-400/35 text-purple-200 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      <Pause className="w-3 h-3" />
                      <span>{st?.progress || 0}%</span>
                    </button>
                  ) : isPaused ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        resumeDownload(track)
                      }}
                      title="Resume download"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Resume</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        saveOffline(track)
                      }}
                      title="Download verified offline audio"
                      className="p-2 rounded-xl bg-white/5 hover:bg-purple-600 text-white/75 hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <ArrowDownToLine className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
