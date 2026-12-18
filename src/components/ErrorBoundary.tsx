import React from 'react'
import { AlertTriangle, RefreshCw, ShieldCheck } from 'lucide-react'

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
}

const TRANSIENT_CACHE_PREFIXES = ['yt_exact_', 'yt_resolved_', 'raiwave_search_cache', 'raiwave_artist_cache']

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Unexpected interface error'
    return { hasError: true, errorMessage: message }
  }

  componentDidCatch(error: unknown) {
    console.error('[RAIWAVE ErrorBoundary]', error)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleSafeSessionReset = () => {
    try {
      localStorage.removeItem('raiwave_last_session_v1')
      const keysToClear: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && TRANSIENT_CACHE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
          keysToClear.push(k)
        }
      }
      keysToClear.forEach((k) => localStorage.removeItem(k))
    } catch {
      // Ignore storage failures
    }
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div
        data-testid="error-boundary-fallback"
        className="min-h-screen w-full bg-[#090D13] text-[#F8FAFC] flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full rounded-3xl bg-[#111522] border border-[#8B5CF6]/30 p-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.75)] space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#C4B5FD]">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold font-heading text-white">
              Something interrupted RAIWAVE
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Your liked songs, playlists, profile, and offline tracks remain safe. Reload to continue listening.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-[#64748B] bg-black/30 rounded-xl px-3 py-2 font-mono break-words">
                {this.state.errorMessage}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white text-sm font-bold shadow-lg cursor-pointer hover:opacity-95 active:scale-95 transition-all"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={this.handleSafeSessionReset}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/90 text-sm font-semibold cursor-pointer active:scale-95 transition-all"
            >
              <ShieldCheck className="w-4 h-4 text-[#A78BFA]" />
              <span>Safe Cache Reset</span>
            </button>
          </div>
        </div>
      </div>
    )
  }
}
