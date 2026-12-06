// Web Audio 5-Band Equalizer, Anti-Clipping Limiter & FFT Visualizer Service
// Chains HTMLAudioElement -> PreGain -> 5 BiquadFilterNodes -> DynamicsCompressorNode -> AnalyserNode -> Destination

export type EqPresetId =
  | 'flat'
  | 'pop'
  | 'rock'
  | 'jazz'
  | 'classical'
  | 'bass'
  | 'vocal'
  | 'custom'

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

export const EQ_PRESETS: Record<
  Exclude<EqPresetId, 'custom'>,
  { label: string; gainsDb: [number, number, number, number, number] }
> = {
  flat: { label: 'Normal', gainsDb: [0, 0, 0, 0, 0] },
  pop: { label: 'Pop', gainsDb: [2, 1, 0, 2, 4] },
  rock: { label: 'Rock', gainsDb: [4, 2, -1, 3, 4] },
  jazz: { label: 'Jazz', gainsDb: [3, 2, 1, 2, 3] },
  classical: { label: 'Classical', gainsDb: [2, 0, -1, 2, 4] },
  bass: { label: 'Deep Bass', gainsDb: [6, 4, 0, 1, 2] },
  vocal: { label: 'Vocal', gainsDb: [-2, 1, 4, 5, 2] },
}

const EQ_STORAGE_KEY = 'raiwave_eq_v1'
export const EQ_UPDATED_EVENT = 'raiwave:eq-updated'

function readStoredEq(): EqSettings {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.gainsDb) && parsed.gainsDb.length === 5) {
        const presetVal = parsed.preset
        const validPreset: EqPresetId =
          presetVal === 'custom' || presetVal in EQ_PRESETS ? (presetVal as EqPresetId) : 'flat'
        return {
          enabled: parsed.enabled !== false,
          preset: validPreset,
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
  private preGain: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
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

  // Preview tone oscillators for interactive EQ sound testing
  private previewNodes: { gain: GainNode; oscs: OscillatorNode[] } | null = null

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.isTabVisible = !document.hidden
      })
    }
  }

  private ensureAudioGraphNodes(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtxClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtxClass) return null

    if (!this.audioContext) {
      this.audioContext = new AudioCtxClass()
    }
    const ctx = this.audioContext

    if (!this.preGain || !this.compressor || !this.analyser || this.eqFilters.length !== 5) {
      this.preGain = ctx.createGain()
      this.preGain.gain.value = 1

      this.eqFilters = EQ_BAND_FREQUENCIES.map((band, idx) => {
        const filter = ctx.createBiquadFilter()
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BAND_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
        filter.frequency.value = band.frequency
        filter.Q.value = idx === 0 || idx === EQ_BAND_FREQUENCIES.length - 1 ? 0.7 : 1.15
        filter.gain.value = this.eqSettings.enabled ? this.eqSettings.gainsDb[idx] : 0
        return filter
      })

      // Soft anti-clipping limiter keeps amplified peaks clean without volume pumping
      this.compressor = ctx.createDynamicsCompressor()
      this.compressor.threshold.value = -2
      this.compressor.knee.value = 6
      this.compressor.ratio.value = 12
      this.compressor.attack.value = 0.003
      this.compressor.release.value = 0.15

      this.analyser = ctx.createAnalyser()
      this.analyser.fftSize = 128
      this.analyser.smoothingTimeConstant = 0.8

      let prevNode: AudioNode = this.preGain
      for (const filter of this.eqFilters) {
        prevNode.connect(filter)
        prevNode = filter
      }
      prevNode.connect(this.compressor)
      this.compressor.connect(this.analyser)
      this.analyser.connect(ctx.destination)
      this.applyEqToNodes()
    }

    return ctx
  }

  /**
   * Safely attach an HTMLAudioElement through the 5-band EQ + anti-clipping graph.
   * Only calls createMediaElementSource once per element to satisfy Web Audio rules.
   */
  public attachAudioElement(audio: HTMLAudioElement): void {
    if (typeof window === 'undefined' || !audio || this.isConnectedToElement) return
    try {
      const ctx = this.ensureAudioGraphNodes()
      if (!ctx || !this.preGain) return
      this.mediaSource = ctx.createMediaElementSource(audio)
      this.mediaSource.connect(this.preGain)
      this.isConnectedToElement = true
    } catch {
      this.isConnectedToElement = false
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

  public getBandGains(): number[] {
    return this.eqFilters.map((f) => f.gain.value)
  }

  private applyEqToNodes(): void {
    if (this.eqFilters.length !== 5 || !this.audioContext || !this.preGain) return
    const now = this.audioContext.currentTime

    // Calculate subtle headroom attenuation proportional to max positive boost to prevent distortion
    const maxBoost = this.eqSettings.enabled ? Math.max(0, ...this.eqSettings.gainsDb) : 0
    const linearTrim = maxBoost > 0 ? Math.pow(10, -(maxBoost * 0.45) / 20) : 1
    this.preGain.gain.setTargetAtTime(linearTrim, now, 0.025)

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
    this.ensureAudioGraphNodes()
    this.resumeContext()
    this.eqSettings = { ...this.eqSettings, enabled }
    this.applyEqToNodes()
    this.persistEq()
    return this.getEqSettings()
  }

  public applyEqPreset(preset: Exclude<EqPresetId, 'custom'>): EqSettings {
    this.ensureAudioGraphNodes()
    this.resumeContext()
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
    this.ensureAudioGraphNodes()
    this.resumeContext()
    const nextGains = [...this.eqSettings.gainsDb] as [number, number, number, number, number]
    nextGains[index] = Math.max(-12, Math.min(12, Math.round(gainDb * 2) / 2))

    // Detect if slider position matches a known preset or custom
    const matchedPreset = (Object.keys(EQ_PRESETS) as Array<Exclude<EqPresetId, 'custom'>>).find((k) =>
      EQ_PRESETS[k].gainsDb.every((g, i) => g === nextGains[i])
    )

    this.eqSettings = {
      enabled: true,
      preset: matchedPreset || 'custom',
      gainsDb: nextGains,
    }
    this.applyEqToNodes()
    this.persistEq()
    return this.getEqSettings()
  }

  /**
   * Starts or stops a warm multi-harmonic preview synth routed strictly through the 5-band EQ chain
   * so listeners can hear every frequency band and preset change live.
   */
  public startEqPreviewTone(): boolean {
    const ctx = this.ensureAudioGraphNodes()
    if (!ctx || !this.preGain) return false
    this.resumeContext()
    this.stopEqPreviewTone()

    const masterToneGain = ctx.createGain()
    masterToneGain.gain.setValueAtTime(0.001, ctx.currentTime)
    masterToneGain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.08)
    masterToneGain.connect(this.preGain)

    // Balanced multi-band harmonics spanning bass (65Hz), mid (262Hz/900Hz), and high (3.5kHz/8kHz)
    const freqs: Array<{ hz: number; type: OscillatorType; amp: number }> = [
      { hz: 65.41, type: 'sine', amp: 0.45 },
      { hz: 220, type: 'triangle', amp: 0.28 },
      { hz: 920, type: 'sine', amp: 0.16 },
      { hz: 3500, type: 'sine', amp: 0.1 },
      { hz: 9500, type: 'sine', amp: 0.08 },
    ]

    const oscs: OscillatorNode[] = freqs.map(({ hz, type, amp }) => {
      const g = ctx.createGain()
      g.gain.value = amp
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = hz
      osc.connect(g)
      g.connect(masterToneGain)
      osc.start()
      return osc
    })

    this.previewNodes = { gain: masterToneGain, oscs }
    return true
  }

  public stopEqPreviewTone(): void {
    if (!this.previewNodes) return
    const { gain, oscs } = this.previewNodes
    this.previewNodes = null
    for (const osc of oscs) {
      try {
        osc.stop()
        osc.disconnect()
      } catch {}
    }
    try {
      gain.disconnect()
    } catch {}
  }

  public isPreviewTonePlaying(): boolean {
    return this.previewNodes !== null
  }

  /**
   * Resumes AudioContext if suspended (browser autoplay policy).
   */
  public resumeContext(): void {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {})
    }
  }

  public isInactive(): boolean {
    return !this.isTabVisible
  }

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
    const hardwareSourceRunning =
      (this.isConnectedToElement && activeEngine === 'audio' && isPlaying && volume > 0) ||
      this.isPreviewTonePlaying()

    if (hardwareSourceRunning && this.analyser) {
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

    if (!isPlaying || volume <= 0) {
      for (let i = 0; i < 64; i++) {
        this.frequencyBuffer[i] = Math.max(0, Math.floor(this.frequencyBuffer[i] * 0.88))
        this.waveformBuffer[i] = 128
      }
      this.bassKick = Math.max(0, this.bassKick * 0.85)
      return {
        frequency: this.frequencyBuffer,
        waveform: this.waveformBuffer,
        isHardwareFFT: false,
        bassKick: this.bassKick,
        midEnergy: 0,
        trebleEnergy: 0,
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
