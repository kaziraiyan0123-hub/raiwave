// Official YouTube IFrame Player API Service
// Hardened for continuous mobile WebView playback without 10-second stalls, focus fights, or spurious restarts.
import { resolveYouTubeVideoId, type YouTubeLookupRequest } from './youtubeResolver'

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void
    YT?: {
      Player: new (
        elementId: string | HTMLElement,
        options: {
          height: string | number
          width: string | number
          videoId?: string
          playerVars?: Record<string, unknown>
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void
            onError?: (event: { data: number }) => void
          }
        }
      ) => YTPlayerInstance
      PlayerState: {
        UNSTARTED: number
        ENDED: number
        PLAYING: number
        PAUSED: number
        BUFFERING: number
        CUED: number
      }
    }
  }
}

export interface YTPlayerInstance {
  playVideo: () => void
  pauseVideo: () => void
  stopVideo: () => void
  seekTo: (seconds: number, allowSeekAhead: boolean) => void
  mute: () => void
  unMute: () => void
  isMuted: () => boolean
  setVolume: (volume: number) => void
  getVolume: () => number
  getPlayerState: () => number
  getCurrentTime: () => number
  getDuration: () => number
  loadVideoById: (videoId: string, startSeconds?: number) => void
  cueVideoById: (videoId: string, startSeconds?: number) => void
  loadPlaylist: (options: { list?: string; listType?: string; index?: number; startSeconds?: number }) => void
  destroy: () => void
}

type StateChangeCallback = (state: 'playing' | 'paused' | 'buffering' | 'ended') => void
type TimeUpdateCallback = (currentTime: number, duration: number) => void

class YouTubeService {
  private player: YTPlayerInstance | null = null
  private isApiLoaded = false
  private isReady = false
  private currentVideoId: string | null = null
  private hasPlayerError = false
  private pendingVideoId: string | null = null
  private pendingStartSeconds = 0
  private pendingPlayOnReady = false
  private isExplicitlyPaused = true
  private isTransitioning = false
  private lastKnownPositionSec = 0
  private lastDurationSec = 0
  private unintendedPauseTimer: number | null = null
  private unintendedPauseRetries = 0
  private playingStartedAt = 0
  private timeInterval: number | null = null
  private targetVolume = 85
  private boundTarget: string | HTMLElement = 'raiwave-youtube-player'

  private onStateChangeCb: StateChangeCallback | null = null
  private onTimeUpdateCb: TimeUpdateCallback | null = null
  private onErrorCb: ((errCode: number) => void) | null = null

  private applyTargetVolume(p: YTPlayerInstance | null = this.player) {
    if (!p) return
    try {
      if (this.targetVolume <= 0) {
        p.mute?.()
        p.setVolume?.(0)
      } else {
        p.unMute?.()
        p.setVolume?.(this.targetVolume)
      }
    } catch {
      // ignore
    }
  }

  private clearPauseRecoveryTimer() {
    if (this.unintendedPauseTimer !== null) {
      window.clearTimeout(this.unintendedPauseTimer)
      this.unintendedPauseTimer = null
    }
  }

  public init() {
    if (this.isApiLoaded || window.YT) {
      if (window.YT && window.YT.Player && !this.player) {
        this.createPlayer()
      }
      return
    }

    this.isApiLoaded = true
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    const firstScriptTag = document.getElementsByTagName('script')[0]
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag)

    window.onYouTubeIframeAPIReady = () => {
      this.createPlayer()
    }
  }

  public bindToElement(target: string | HTMLElement) {
    this.boundTarget = target
    if (window.YT && window.YT.Player) {
      this.createPlayer(target)
    } else {
      this.init()
    }
  }

  private createPlayer(target = this.boundTarget) {
    if (this.player || !window.YT || !window.YT.Player) return

    if (typeof target === 'string' && !document.getElementById(target)) {
      return
    }

    try {
      this.player = new window.YT.Player(target, {
        height: '100%',
        width: '100%',
        videoId: this.pendingVideoId || '',
        playerVars: {
          autoplay: 1,
          enablejsapi: 1,
          playsinline: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            this.isReady = true
            this.startTimeTracker()
            this.applyTargetVolume(event.target)
            if (this.pendingVideoId) {
              const vid = this.pendingVideoId
              const startSec = this.pendingStartSeconds || 0
              const shouldAutoplay = this.pendingPlayOnReady
              this.pendingVideoId = null
              this.pendingStartSeconds = 0
              this.pendingPlayOnReady = false
              this.currentVideoId = vid
              this.lastKnownPositionSec = startSec
              if (shouldAutoplay) {
                event.target.loadVideoById(vid, startSec)
              } else {
                event.target.cueVideoById(vid, startSec)
              }
            }
          },
          onStateChange: (event) => {
            if (!window.YT) return
            const ps = window.YT.PlayerState

            if (event.data === ps.PLAYING) {
              this.clearPauseRecoveryTimer()
              this.hasPlayerError = false
              this.isExplicitlyPaused = false
              this.isTransitioning = false
              if (this.playingStartedAt === 0) {
                this.playingStartedAt = Date.now()
              } else if (Date.now() - this.playingStartedAt > 4000) {
                this.unintendedPauseRetries = 0
              }
              this.applyTargetVolume()
              this.onStateChangeCb?.('playing')
            } else if (event.data === ps.PAUSED) {
              this.clearPauseRecoveryTimer()
              if (this.isExplicitlyPaused || this.isTransitioning) {
                this.onStateChangeCb?.('paused')
                return
              }

              // Unexpected PAUSED while actively streaming on mobile (buffer hiccup or WebView transient pause).
              // Recover smoothly once after a short debounce instead of oscillating isPlaying state!
              if (this.unintendedPauseRetries < 3) {
                this.unintendedPauseRetries += 1
                this.unintendedPauseTimer = window.setTimeout(() => {
                  this.unintendedPauseTimer = null
                  if (!this.isExplicitlyPaused && !this.isTransitioning && this.player && this.isReady) {
                    try {
                      if (this.player.getPlayerState?.() === ps.PAUSED) {
                        this.applyTargetVolume()
                        this.player.playVideo()
                      }
                    } catch {}
                  }
                }, 260)
              } else {
                this.isExplicitlyPaused = true
                this.onStateChangeCb?.('paused')
              }
            } else if (event.data === ps.CUED) {
              if (!this.isExplicitlyPaused && !this.isTransitioning) {
                // If YouTube re-cued mid-song, resume at lastKnownPositionSec rather than restarting at 0:00!
                try {
                  this.applyTargetVolume()
                  if (this.lastKnownPositionSec > 2) {
                    this.player?.seekTo(this.lastKnownPositionSec, true)
                  }
                  this.player?.playVideo()
                } catch {}
              }
            } else if (event.data === ps.ENDED) {
              this.clearPauseRecoveryTimer()
              if (this.isTransitioning) {
                return
              }
              const cur = this.player?.getCurrentTime() || this.lastKnownPositionSec || 0
              const tot = this.player?.getDuration() || this.lastDurationSec || 0
              if (tot > 5 && cur < Math.max(5, tot - 5)) {
                return
              }
              this.onStateChangeCb?.('ended')
            } else if (event.data === ps.BUFFERING) {
              this.clearPauseRecoveryTimer()
              this.onStateChangeCb?.('buffering')
            }
          },
          onError: (event) => {
            this.clearPauseRecoveryTimer()
            this.hasPlayerError = true
            console.warn('YouTube Player error code:', event.data)
            this.onErrorCb?.(event.data)
          },
        },
      })
    } catch (err) {
      console.warn('Failed to initialize YouTube IFrame Player:', err)
    }
  }

  private startTimeTracker() {
    if (this.timeInterval !== null) {
      clearInterval(this.timeInterval)
    }

    this.timeInterval = window.setInterval(() => {
      if (this.player && this.isReady) {
        try {
          const current = this.player.getCurrentTime() || 0
          const total = this.player.getDuration() || 0
          if (total > 0) {
            this.lastKnownPositionSec = current
            this.lastDurationSec = total
            this.onTimeUpdateCb?.(current, total)
          }
        } catch {
          // ignore transient poll exceptions
        }
      }
    }, 250)
  }

  public setCallbacks(callbacks: {
    onStateChange?: StateChangeCallback
    onTimeUpdate?: TimeUpdateCallback
    onError?: (code: number) => void
  }) {
    if (callbacks.onStateChange) this.onStateChangeCb = callbacks.onStateChange
    if (callbacks.onTimeUpdate) this.onTimeUpdateCb = callbacks.onTimeUpdate
    if (callbacks.onError) this.onErrorCb = callbacks.onError
  }

  public loadVideo(videoId: string, playImmediately = true, startSeconds = 0) {
    this.clearPauseRecoveryTimer()
    this.hasPlayerError = false
    this.isExplicitlyPaused = !playImmediately
    this.isTransitioning = true
    this.unintendedPauseRetries = 0
    this.playingStartedAt = 0
    this.lastKnownPositionSec = Math.max(0, startSeconds)
    this.lastDurationSec = 0
    this.currentVideoId = videoId

    if (this.player && this.isReady && typeof this.player.loadVideoById === 'function') {
      try {
        this.applyTargetVolume()
        if (playImmediately) {
          // loadVideoById auto-plays cleanly; do NOT double-call playVideo() to avoid 2x start race
          this.player.loadVideoById(videoId, Math.max(0, startSeconds))
        } else {
          this.player.cueVideoById(videoId, Math.max(0, startSeconds))
        }
      } catch (err) {
        console.warn('Failed to load video on YT player:', err)
      }
    } else {
      this.pendingVideoId = videoId
      this.pendingStartSeconds = Math.max(0, startSeconds)
      this.pendingPlayOnReady = playImmediately
    }
  }

  public async loadSearchQuery(
    queryOrReq: string | YouTubeLookupRequest,
    excludeIds: string[] = []
  ): Promise<string | null> {
    const resolvedId = await resolveYouTubeVideoId(queryOrReq, excludeIds)
    if (resolvedId) {
      return resolvedId
    }

    console.warn('Could not resolve embeddable video ID for query:', queryOrReq)
    return null
  }

  public play() {
    this.clearPauseRecoveryTimer()
    this.isExplicitlyPaused = false
    this.unintendedPauseRetries = 0
    if (this.hasPlayerError && this.currentVideoId) {
      this.loadVideo(this.currentVideoId, true, this.lastKnownPositionSec)
      return
    }
    if (this.player && this.isReady && typeof this.player.playVideo === 'function') {
      try {
        this.applyTargetVolume()
        this.player.playVideo()
      } catch (err) {
        console.warn('Error playing YT player:', err)
      }
    } else {
      this.pendingPlayOnReady = true
    }
  }

  public pause() {
    this.clearPauseRecoveryTimer()
    this.isExplicitlyPaused = true
    this.pendingPlayOnReady = false
    if (this.player && this.isReady && typeof this.player.pauseVideo === 'function') {
      try {
        this.player.pauseVideo()
      } catch (err) {
        console.warn('Error pausing YT player:', err)
      }
    }
  }

  public seekTo(seconds: number) {
    const safeSec = Math.max(0, seconds)
    this.lastKnownPositionSec = safeSec
    if (this.player && this.isReady && typeof this.player.seekTo === 'function') {
      try {
        this.player.seekTo(safeSec, true)
      } catch (err) {
        console.warn('Error seeking YT player:', err)
      }
    }
  }

  public getCurrentVideoId(): string | null {
    return this.currentVideoId
  }

  public getTargetVolume(): number {
    return this.targetVolume
  }

  public setVolume(vol0to1: number) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(vol0to1) ? vol0to1 : 0.85))
    this.targetVolume = Math.round(clamped * 100)
    if (this.player && this.isReady) {
      this.applyTargetVolume()
    }
  }
}

export const youtubeService = new YouTubeService()
