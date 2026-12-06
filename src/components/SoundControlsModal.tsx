import React from 'react'
import { Sliders, Moon, RotateCcw, Power, X, Info } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import {
  EQ_BAND_FREQUENCIES,
  EQ_PRESETS,
  type EqPresetId,
} from '../services/visualizerAudioService'

interface SoundControlsModalProps {
  isOpen: boolean
  onClose: () => void
}

const SLEEP_OPTIONS = [15, 30, 45, 60, 90]

function formatCountdown(secs: number): string {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export const SoundControlsModal: React.FC<SoundControlsModalProps> = ({ isOpen, onClose }) => {
  const {
    activeEngine,
    eqSettings,
    setEqEnabled,
    applyEqPreset,
    setEqBandGain,
    sleepTimerMinutes,
    sleepTimerRemainingSec,
    setSleepTimer,
  } = usePlayer()

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#0F111A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA]">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-heading">Sound Stage & Sleep Timer</h3>
              <p className="text-[11px] text-[#94A3B8]">5-Band Web Audio Equalizer & Playback Schedule</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close Sound Controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Equalizer Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/90">5-Band Equalizer</p>
              <p className="text-[11px] text-[#94A3B8]">Shape bass, vocals, and high-frequency sparkle</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => applyEqPreset('flat')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-[#CBD5E1] cursor-pointer"
                title="Reset EQ to Studio Flat"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
              <button
                onClick={() => setEqEnabled(!eqSettings.enabled)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  eqSettings.enabled
                    ? 'bg-[#8B5CF6] border-[#A78BFA] text-white shadow-lg shadow-[#8B5CF6]/25'
                    : 'bg-white/5 border-white/10 text-[#94A3B8]'
                }`}
              >
                <Power className="w-3 h-3" /> {eqSettings.enabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {activeEngine === 'youtube' && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px] text-amber-200/90">
              <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                YouTube stream audio plays inside a cross-origin frame and bypasses Web Audio filters. Your EQ curve automatically applies to offline/HTML5 audio tracks.
              </span>
            </div>
          )}

          {/* Presets */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((presetKey) => {
              const isSelected = eqSettings.preset === presetKey
              return (
                <button
                  key={presetKey}
                  onClick={() => applyEqPreset(presetKey)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/50 text-[#A78BFA]'
                      : 'bg-[#161926] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {EQ_PRESETS[presetKey].label}
                </button>
              )
            })}
          </div>

          {/* 5 Frequency Sliders */}
          <div className="grid grid-cols-5 gap-2 bg-[#161926]/80 border border-white/10 rounded-2xl p-4">
            {EQ_BAND_FREQUENCIES.map((band, idx) => {
              const gain = eqSettings.gainsDb[idx] || 0
              return (
                <div key={band.frequency} className="flex flex-col items-center gap-2">
                  <span className="text-[11px] font-mono font-bold text-[#A78BFA]">
                    {gain > 0 ? `+${gain}` : gain}dB
                  </span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={gain}
                    disabled={!eqSettings.enabled}
                    onChange={(e) => setEqBandGain(idx, Number(e.target.value))}
                    aria-label={`${band.label} equalizer gain`}
                    className="h-24 w-2 accent-[#8B5CF6] cursor-pointer [writing-mode:vertical-lr] [direction:rtl] disabled:opacity-40"
                  />
                  <span className="text-[11px] font-semibold text-[#94A3B8]">{band.label}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Sleep Timer Section */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-[#06B6D4]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white/90">Sleep Timer</p>
                <p className="text-[11px] text-[#94A3B8]">Automatically pause music when your session winds down</p>
              </div>
            </div>
            {sleepTimerRemainingSec !== null && (
              <span className="px-2.5 py-1 rounded-full bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-xs font-mono font-bold text-[#67E8F9]">
                {formatCountdown(sleepTimerRemainingSec)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSleepTimer(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                sleepTimerMinutes === null
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-[#161926] border-white/10 text-[#94A3B8] hover:text-white'
              }`}
            >
              Off
            </button>
            {SLEEP_OPTIONS.map((mins) => (
              <button
                key={mins}
                onClick={() => setSleepTimer(mins)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  sleepTimerMinutes === mins
                    ? 'bg-[#06B6D4]/20 border-[#06B6D4]/50 text-[#67E8F9]'
                    : 'bg-[#161926] border-white/10 text-[#94A3B8] hover:text-white'
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
