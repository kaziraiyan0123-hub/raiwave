// Cross-Device Over-The-Air (OTA) Asset Auto-Updater
// Syncs updated HTML, JS, CSS, and Service Worker bundles across Web/PWA, Mobile Browsers,
// Android WebView (RAIWAVE.apk), and Windows WebView2 (RAIWAVE.exe) without reinstalling binaries.

export type AutoUpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'up-to-date' | 'error'

export interface VersionManifest {
  version: string
  buildId: string
  builtAt: string
  assets: string[]
  minNativeVersion?: string
}

export interface AutoUpdateSnapshot {
  status: AutoUpdateStatus
  currentBuildId: string
  appVersion: string
  remoteManifest: VersionManifest | null
  lastCheckedAt: number | null
  downloadedFilesCount: number
  error: string | null
}

const APPLIED_BUILD_SESSION_KEY = 'raiwave_ota_applied_build'
const MIN_CHECK_INTERVAL_MS = 45_000
const BACKGROUND_POLL_MS = 180_000

export function getRunningBuildId(): string {
  return typeof __RAIWAVE_BUILD_ID__ !== 'undefined' ? __RAIWAVE_BUILD_ID__ : 'dev-local'
}

export function getRunningAppVersion(): string {
  return typeof __RAIWAVE_APP_VERSION__ !== 'undefined' ? __RAIWAVE_APP_VERSION__ : '2.0.0'
}

class AutoUpdateService {
  private snapshot: AutoUpdateSnapshot = {
    status: 'idle',
    currentBuildId: getRunningBuildId(),
    appVersion: getRunningAppVersion(),
    remoteManifest: null,
    lastCheckedAt: null,
    downloadedFilesCount: 0,
    error: null,
  }

  private listeners = new Set<(snap: AutoUpdateSnapshot) => void>()
  private checkInFlight: Promise<AutoUpdateSnapshot> | null = null
  private started = false
  private pollTimer: number | null = null
  private applying = false

  public getSnapshot(): AutoUpdateSnapshot {
    return { ...this.snapshot }
  }

  public subscribe(listener: (snap: AutoUpdateSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.getSnapshot())
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(partial: Partial<AutoUpdateSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial }
    const copy = this.getSnapshot()
    this.listeners.forEach((cb) => {
      try {
        cb(copy)
      } catch {}
    })
  }

  public wasBuildAlreadyAppliedThisSession(buildId: string): boolean {
    try {
      return sessionStorage.getItem(APPLIED_BUILD_SESSION_KEY) === buildId
    } catch {
      return false
    }
  }

  public startAutoChecks() {
    if (this.started || typeof window === 'undefined') return
    this.started = true

    // Expose hook so Android MainActivity.onResume & Windows WebView2 Activated can trigger instant checks
    ;(window as unknown as { __raiwaveCheckOta?: (force?: boolean) => Promise<AutoUpdateSnapshot> }).__raiwaveCheckOta =
      (force = true) => this.checkForUpdates(force)

    // Initial non-blocking check right after first paint
    window.setTimeout(() => {
      void this.checkForUpdates(true)
    }, 2500)

    // Periodic check every 3 minutes
    this.pollTimer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        void this.checkForUpdates(false)
      }
    }, BACKGROUND_POLL_MS)

    const triggerSoftCheck = () => {
      void this.checkForUpdates(false)
    }

    window.addEventListener('online', () => void this.checkForUpdates(true))
    window.addEventListener('focus', triggerSoftCheck)
    window.addEventListener('pageshow', triggerSoftCheck)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerSoftCheck()
      }
    })

    // Also listen for newly installed Service Workers ready to take over
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              // Ensure /version.json is checked whenever SW installs a fresh worker
              void this.checkForUpdates(true)
            }
          })
        })
      }).catch(() => {})
    }
  }

  public async checkForUpdates(force = false): Promise<AutoUpdateSnapshot> {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return this.getSnapshot()
    }
    if (!navigator.onLine) {
      return this.getSnapshot()
    }
    if (this.checkInFlight) {
      return this.checkInFlight
    }
    if (
      !force &&
      this.snapshot.lastCheckedAt &&
      Date.now() - this.snapshot.lastCheckedAt < MIN_CHECK_INTERVAL_MS
    ) {
      return this.getSnapshot()
    }
    // If an update is already staged & ready, no need to keep re-downloading it
    if (this.snapshot.status === 'ready' && !force) {
      return this.getSnapshot()
    }

    this.checkInFlight = this.performCheck().finally(() => {
      this.checkInFlight = null
    })
    return this.checkInFlight
  }

  private async performCheck(): Promise<AutoUpdateSnapshot> {
    this.emit({ status: 'checking', error: null })

    try {
      const res = await fetch(`/version.json?ts=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(8000),
      })

      if (!res.ok) {
        this.emit({ status: 'idle', lastCheckedAt: Date.now() })
        return this.getSnapshot()
      }

      const manifest = (await res.json()) as Partial<VersionManifest>
      if (!manifest?.buildId || typeof manifest.buildId !== 'string') {
        this.emit({ status: 'idle', lastCheckedAt: Date.now() })
        return this.getSnapshot()
      }

      const normalizedManifest: VersionManifest = {
        version: manifest.version || getRunningAppVersion(),
        buildId: manifest.buildId,
        builtAt: manifest.builtAt || '',
        assets: Array.isArray(manifest.assets) ? manifest.assets : [],
        minNativeVersion: typeof manifest.minNativeVersion === 'string' ? manifest.minNativeVersion : undefined,
      }

      // Check native binary compatibility if manifest specifies a minimum Android native version
      const androidMedia = (window as unknown as { AndroidMedia?: { getNativeVersion?: () => string } }).AndroidMedia
      if (normalizedManifest.minNativeVersion && androidMedia && typeof androidMedia.getNativeVersion === 'function') {
        try {
          const nativeVer = androidMedia.getNativeVersion() || '0.0.0'
          const toTuple = (v: string) => v.split('.').map((p) => Number.parseInt(p, 10) || 0)
          const cur = toTuple(nativeVer)
          const req = toTuple(normalizedManifest.minNativeVersion)
          const compatible =
            cur[0] > req[0] ||
            (cur[0] === req[0] && cur[1] > req[1]) ||
            (cur[0] === req[0] && cur[1] === req[1] && cur[2] >= req[2])
          if (!compatible) {
            this.emit({
              status: 'up-to-date',
              remoteManifest: normalizedManifest,
              lastCheckedAt: Date.now(),
              error: null,
            })
            return this.getSnapshot()
          }
        } catch {}
      }

      // Same build running -> ensure status reflects up-to-date
      if (normalizedManifest.buildId === this.snapshot.currentBuildId) {
        try {
          const applied = sessionStorage.getItem(APPLIED_BUILD_SESSION_KEY)
          if (applied === normalizedManifest.buildId) {
            sessionStorage.removeItem(APPLIED_BUILD_SESSION_KEY)
          }
        } catch {}
        this.emit({
          status: 'up-to-date',
          remoteManifest: normalizedManifest,
          lastCheckedAt: Date.now(),
        })
        return this.getSnapshot()
      }

      // New build detected! Download updated HTML/JS/CSS files silently in background
      this.emit({
        status: 'downloading',
        remoteManifest: normalizedManifest,
        lastCheckedAt: Date.now(),
      })

      const filesToRefresh = Array.from(
        new Set(['/', '/index.html', ...normalizedManifest.assets.filter((a) => typeof a === 'string' && a.startsWith('/'))])
      )

      // 1. Update Service Worker if present and push precache list
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration()
          if (reg) {
            await reg.update().catch(() => {})
            const worker = reg.waiting || reg.installing || reg.active
            worker?.postMessage({ type: 'PRECACHE_ASSETS', urls: filesToRefresh })
          }
        } catch {}
      }

      // 2. Directly fetch the new document + asset URLs into HTTP/SW cache and verify integrity before readiness
      let fetchedCount = 0
      let integrityError = false
      await Promise.all(
        filesToRefresh.map(async (url) => {
          try {
            const fileRes = await fetch(url, { cache: 'reload', signal: AbortSignal.timeout(10000) })
            if (!fileRes.ok) return
            const cType = (fileRes.headers.get('content-type') || '').toLowerCase()
            const isScriptOrStyle = url.includes('/assets/') || url.endsWith('.js') || url.endsWith('.css')
            if (isScriptOrStyle && cType.includes('text/html')) {
              integrityError = true
              return
            }
            fetchedCount++
          } catch {}
        })
      )

      if (integrityError || (filesToRefresh.length > 0 && fetchedCount === 0)) {
        this.emit({
          status: 'error',
          error: integrityError ? 'Update asset integrity verification failed' : 'Could not cache update files',
          lastCheckedAt: Date.now(),
        })
        return this.getSnapshot()
      }

      this.emit({
        status: 'ready',
        remoteManifest: normalizedManifest,
        downloadedFilesCount: fetchedCount,
        lastCheckedAt: Date.now(),
      })
      return this.getSnapshot()
    } catch (err) {
      this.emit({
        status: 'error',
        error: err instanceof Error ? err.message : 'Update check failed',
        lastCheckedAt: Date.now(),
      })
      return this.getSnapshot()
    }
  }

  public async applyUpdate(): Promise<void> {
    if (this.applying) return
    this.applying = true

    const targetBuild = this.snapshot.remoteManifest?.buildId
    if (targetBuild) {
      try {
        sessionStorage.setItem(APPLIED_BUILD_SESSION_KEY, targetBuild)
      } catch {}
    }

    // Activate waiting Service Worker if present
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' })
          await new Promise((r) => setTimeout(r, 200))
        }
      } catch {}
    }

    // 1. Android APK WebView bridge: clears ONLY HTTP disk cache (preserves user profile & offline music)
    const androidBridge = (window as unknown as { AndroidMedia?: { reloadUpdatedApp?: () => void } }).AndroidMedia
    if (androidBridge && typeof androidBridge.reloadUpdatedApp === 'function') {
      try {
        androidBridge.reloadUpdatedApp()
        return
      } catch {}
    }

    // 2. Windows Desktop WebView2 bridge: clears ONLY DiskCache (preserves localStorage, IndexedDB, & offline music)
    const webview = (window as unknown as { chrome?: { webview?: { postMessage: (msg: unknown) => void } } }).chrome
      ?.webview
    if (webview && typeof webview.postMessage === 'function') {
      try {
        webview.postMessage({ action: 'otaReload' })
        return
      } catch {}
    }

    // 3. Web / PWA / Mobile Browser clean reload preserving #app vs website hash
    window.location.reload()
  }

  public destroyForTests() {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer)
      this.pollTimer = null
    }
    this.started = false
  }
}

export const autoUpdateService = new AutoUpdateService()
