// Advanced Music Visualizer & 5-Band Web Audio Equalizer Service
// Connects HTMLAudioElement through a 5-band BiquadFilterNode chain into AnalyserNode
// for real-time audio shaping and FFT visualization, with rhythmic fallback for YouTube iframes.

export type EqPresetId = 'flat' | 'bass' | 'vocal' | 'night' | 'acoustic'

export interface EqBand {
  frequency: number
  label: string
  gainDb: number // -12 .. +12
}

export interface EqSettings {
  enabled: boolean
  preset: EqPresetId
  gainsDb: [number, number, number, number, number]
}

export const EQ_BAND_FREQUENCIES: Array<{ frequency: number; label: string }> = [
  { frequency: 60, label: '60Hz' },
  { frequency: 230, label: '230Hz' },
  { frequency: 910, label: '910Hz' },
  { frequency: 3600, label: '3.6kHz' },
  { frequency: 12000, label: '12kHz' },
]

export const EQ_PRESETS: Record<EqPresetId, { label: string; gainsDb: [number, number, number, number, number] }> = {
  flat: { label: 'Studio Flat', gainsDb: [0, 0, 0, 0, 0] },
  bass: { label: 'Deep Obsidian Bass', gainsDb: [6, 4, 0, 1, 2] },
  vocal: { label: 'Crystal Vocals', gainsDb: [-2, 1, 4, 5, 2] },
  night: { label: 'Late Night Warmth', gainsDb: [3, 2, -1, 1, -2] },
  acoustic: { label: 'Acoustic Stage', gainsDb: [2, 1, 2, 3, 4] },
}

const EQ_STORAGE_KEY = 'raiwave_eq_v1'
export const EQ_UPDATED_EVENT = 'raiwave:eq-updated'

function readStoredEq(): EqSettings {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.gainsDb) && parsed.gainsDb.length === 5) {
        return {
          enabled: Boolean(parsed.enabled),
          preset: parsed.preset in EQ_PRESETS ? (parsed.preset as EqPresetId) : 'flat',
          gainsDb: parsed.gainsDb.map((v: unknown) => Math.max(-12, Math.min(12, Number(v) || 0))) as [
            number,
            number,
            number,
            number,
            number,
          ],
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { enabled: true, preset: 'flat', gainsDb: [0, 0, 0, 0, 0] }
}

class VisualizerAudioService {
  private audioContext: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private mediaSource: MediaElementAudioSourceNode | null = null
  private eqFilters: BiquadFilterNode[] = []
  private eqSettings: EqSettings = readStoredEq()
  private frequencyBuffer: Uint8Array = new Uint8Array(64)
  private waveformBuffer: Uint8Array = new Uint8Array(64)
  private isConnectedToElement = false
  private isTabVisible = true
  private lastTime = 0
  private beatPhase = 0
  private bassKick = 0

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.isTabVisible = !document.hidden
      })
    }
  }

  /**
   * Safely attach an HTMLAudioElement through a 5-band BiquadFilterNode EQ chain to AnalyserNode.
   * Only calls createMediaElementSource once per element to satisfy Web Audio specifications.
   */
  public attachAudioElement(audio: HTMLAudioElement): void {
    if (typeof window === 'undefined') return
    if (this.isConnectedToElement || !audio) return

    try {
      const AudioCtxClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtxClass) return

      this.audioContext = new AudioCtxClass()
      this.analyser = this.audioContext.createAnalyser()
      this.analyser.fftSize = 128 // 64 frequency bins for optimal visual fidelity & 60fps performance
      this.analyser.smoothingTimeConstant = 0.82

      this.mediaSource = this.audioContext.createMediaElementSource(audio)

      // Build 5-band EQ filter graph: lowshelf -> 3 peaking -> highshelf
      this.eqFilters = EQ_BAND_FREQUENCIES.map((band, idx) => {
        const filter = this.audioContext!.createBiquadFilter()
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BAND_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
        filter.frequency.value = band.frequency
        filter.Q.value = idx === 0 || idx === EQ_BAND_FREQUENCIES.length - 1 ? 0.7 : 1.15
        filter.gain.value = this.eqSettings.enabled ? this.eqSettings.gainsDb[idx] : 0
        return filter
      })

      let prevNode: AudioNode = this.mediaSource
      for (const filter of this.eqFilters) {
        prevNode.connect(filter)
        prevNode = filter
      }
      prevNode.connect(this.analyser)
      this.analyser.connect(this.audioContext.destination)
      this.isConnectedToElement = true
    } catch {
      // Cross-origin or Web Audio failure falls back cleanly
      this.isConnectedToElement = false
      this.eqFilters = []
    }
  }

  public getEqSettings(): EqSettings {
    return {
      ...this.eqSettings,
      gainsDb: [...this.eqSettings.gainsDb] as [number, number, number, number, number],
    }
  }

  public isHardwareEqConnected(): boolean {
    return this.isConnectedToElement && this.eqFilters.length === 5
  }

  private applyEqToNodes(): void {
    if (this.eqFilters.length !== 5 || !this.audioContext) return
    const now = this.audioContext.currentTime
    this.eqFilters.forEach((filter, idx) => {
      const targetGain = this.eqSettings.enabled ? this.eqSettings.gainsDb[idx] : 0
      filter.gain.setTargetAtTime(targetGain, now, 0.025)
    })
  }

  private persistEq(): void {
    try {
      localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(this.eqSettings))
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(EQ_UPDATED_EVENT, { detail: this.getEqSettings() }))
      }
    } catch {
      // Ignore storage errors
    }
  }

  public setEqEnabled(enabled: boolean): EqSettings {
    this.eqSettings = { ...this.eqSettings, enabled }
    this.applyEqToNodes()
    this.persistEq()
    return this.getEqSettings()
  }

  public applyEqPreset(preset: EqPresetId): EqSettings {
    const def = EQ_PRESETS[preset] || EQ_PRESETS.flat
    this.eqSettings = {
      enabled: true,
      preset,
      gainsDb: [...def.gainsDb] as [number, number, number, number, number],
    }
    this.applyEqToNodes()
    this.persistEq()
    return this.getEqSettings()
  }

  public setEqBandGain(index: number, gainDb: number): EqSettings {
    if (index < 0 || index > 4) return this.getEqSettings()
    const nextGains = [...this.eqSettings.gainsDb] as [number, number, number, number, number]
    nextGains[index] = Math.max(-12, Math.min(12, Math.round(gainDb * 2) / 2))
    this.eqSettings = {
      enabled: true,
      preset: 'flat',
      gainsDb: nextGains,
    }
    this.applyEqToNodes()
    this.persistEq()
    return this.getEqSettings()
  }

  /**
   * Resumes AudioContext if suspended (browser autoplay policy).
   */
  public resumeContext(): void {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {})
    }
  }

  /**
   * Check if current tab is active and visible.
   */
  public isInactive(): boolean {
    return !this.isTabVisible
  }

  /**
   * Retrieves real-time frequency and waveform arrays.
   * If real Web Audio API is connected and producing signal, returns hardware FFT bytes.
   * Otherwise, provides rhythmic acoustic spectrum driven by playback timing.
   */
  public getAudioData(
    isPlaying: boolean,
    currentTime: number,
    volume: number,
    activeEngine: 'audio' | 'youtube'
  ): {
    frequency: Uint8Array
    waveform: Uint8Array
    isHardwareFFT: boolean
    bassKick: number
    midEnergy: number
    trebleEnergy: number
  } {
    if (!isPlaying || volume <= 0) {
      for (let i = 0; i < 64; i++) {
        this.frequencyBuffer[i] = Math.max(0, Math.floor(this.frequencyBuffer[i] * 0.88))
        this.waveformBuffer[i] = 128
      }
      this.bassKick = Math.max(0, this.bassKick * 0.85)
      return {
        frequency: this.frequencyBuffer,
        waveform: this.waveformBuffer,
        isHardwareFFT: this.isConnectedToElement && activeEngine === 'audio',
        bassKick: this.bassKick,
        midEnergy: 0,
        trebleEnergy: 0,
      }
    }

    if (this.isConnectedToElement && this.analyser && activeEngine === 'audio') {
      this.resumeContext()
      const testBuffer = new Uint8Array(64)
      ;(this.analyser as unknown as { getByteFrequencyData: (arr: Uint8Array) => void }).getByteFrequencyData(
        testBuffer
      )

      let totalEnergy = 0
      for (let i = 0; i < 64; i++) totalEnergy += testBuffer[i]

      if (totalEnergy > 10) {
        this.frequencyBuffer = testBuffer
        ;(this.analyser as unknown as { getByteTimeDomainData: (arr: Uint8Array) => void }).getByteTimeDomainData(
          this.waveformBuffer
        )

        const bassAvg = (testBuffer[0] + testBuffer[1] + testBuffer[2] + testBuffer[3]) / (4 * 255)
        this.bassKick = bassAvg

        let midSum = 0
        for (let m = 4; m <= 24; m++) midSum += testBuffer[m]
        const midEnergy = midSum / (21 * 255)

        let trebleSum = 0
        for (let tr = 25; tr < 64; tr++) trebleSum += testBuffer[tr]
        const trebleEnergy = trebleSum / (39 * 255)

        return {
          frequency: this.frequencyBuffer,
          waveform: this.waveformBuffer,
          isHardwareFFT: true,
          bassKick: this.bassKick,
          midEnergy,
          trebleEnergy,
        }
      }
    }

    const now = performance.now() / 1000
    const dt = this.lastTime > 0 ? Math.min(now - this.lastTime, 0.1) : 0.016
    this.lastTime = now

    const bpm = 124
    const beatFrequency = bpm / 60
    this.beatPhase = (this.beatPhase + dt * beatFrequency * Math.PI * 2) % (Math.PI * 2)

    const rawKick = Math.pow(Math.max(0, Math.sin(this.beatPhase)), 6)
    this.bassKick = rawKick * 0.85 + Math.random() * 0.15

    const volFactor = Math.min(1, Math.max(0.1, volume))
    let midSum = 0
    let trebleSum = 0

    for (let i = 0; i < 64; i++) {
      const harmonic = i / 64
      const subBassWeight = Math.exp(-i / 8) * this.bassKick * 240
      const midWave = Math.sin(currentTime * 3 + i * 0.4) * 40 + 60
      const trebleSparkle = (Math.sin(currentTime * 12 + i * 1.5) * 0.5 + 0.5) * 45 * (1 - harmonic * 0.5)

      const targetVal = Math.min(255, Math.max(8, (subBassWeight + midWave + trebleSparkle) * volFactor))

      this.frequencyBuffer[i] = Math.round(this.frequencyBuffer[i] * 0.7 + targetVal * 0.3)

      if (i >= 4 && i <= 24) midSum += this.frequencyBuffer[i]
      if (i > 24) trebleSum += this.frequencyBuffer[i]

      const waveOffset =
        Math.sin(currentTime * 8 + (i / 64) * Math.PI * 4) * 45 * volFactor * (this.bassKick + 0.4)
      this.waveformBuffer[i] = Math.round(128 + waveOffset)
    }

    return {
      frequency: this.frequencyBuffer,
      waveform: this.waveformBuffer,
      isHardwareFFT: false,
      bassKick: this.bassKick,
      midEnergy: midSum / (21 * 255),
      trebleEnergy: trebleSum / (39 * 255),
    }
  }
}

export const visualizerAudioService = new VisualizerAudioService()
