import React, { useEffect, useState } from 'react'
import { RefreshCw, Sparkles, X } from 'lucide-react'
import { autoUpdateService, type AutoUpdateSnapshot } from '../services/autoUpdateService'
import { usePlayer } from '../context/PlayerContext'

export const AutoUpdateBanner: React.FC = () => {
  const { isPlaying, currentTrack } = usePlayer()
  const [snap, setSnap] = useState<AutoUpdateSnapshot>(() => autoUpdateService.getSnapshot())
  const [dismissedBuildId, setDismissedBuildId] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  useEffect(() => {
    autoUpdateService.startAutoChecks()
    return autoUpdateService.subscribe(setSnap)
  }, [])

  // Auto-apply silently ONLY when update files are ready, no track is loaded/playing, and user isn't typing
  useEffect(() => {
    if (snap.status !== 'ready' || !snap.remoteManifest?.buildId) return
    const targetBuild = snap.remoteManifest.buildId

    if (autoUpdateService.wasBuildAlreadyAppliedThisSession(targetBuild)) return
    if (dismissedBuildId === targetBuild) return
    if (isPlaying || currentTrack !== null) return

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null
    const isTyping =
      activeEl instanceof HTMLInputElement ||
      activeEl instanceof HTMLTextAreaElement ||
      (activeEl instanceof HTMLElement && activeEl.isContentEditable)
    if (isTyping) return

    const timer = window.setTimeout(() => {
      setIsApplying(true)
      void autoUpdateService.applyUpdate()
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [snap.status, snap.remoteManifest?.buildId, isPlaying, currentTrack, dismissedBuildId])

  if (snap.status !== 'ready' || !snap.remoteManifest?.buildId) {
    return null
  }

  const targetBuild = snap.remoteManifest.buildId
  if (dismissedBuildId === targetBuild && !isApplying) {
    return null
  }

  const handleApplyNow = () => {
    setIsApplying(true)
    void autoUpdateService.applyUpdate()
  }

  return (
    <div
      data-testid="ota-update-banner"
      role="status"
      aria-live="polite"
      className="fixed bottom-[138px] md:bottom-[106px] right-3 left-3 sm:left-auto sm:right-5 sm:max-w-sm z-[75] pointer-events-auto animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#131122]/95 backdrop-blur-2xl border border-[#8B5CF6]/45 shadow-[0_14px_40px_rgba(0,0,0,0.75),0_0_25px_rgba(139,92,246,0.28)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/35 flex items-center justify-center text-[#C4B5FD] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white font-heading truncate">
              {isApplying ? 'Applying update...' : 'Update Ready'}
            </p>
            <p className="text-[11px] text-[#A78BFA] truncate">
              v{snap.remoteManifest.version} • No app download needed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="ota-apply-btn"
            onClick={handleApplyNow}
            disabled={isApplying}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 text-white text-[11px] font-bold shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${isApplying ? 'animate-spin' : ''}`} />
            <span>{isApplying ? 'Updating' : 'Update'}</span>
          </button>
          {!isApplying && (
            <button
              type="button"
              onClick={() => setDismissedBuildId(targetBuild)}
              aria-label="Dismiss update notification"
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
