import React, { useState, useEffect, useMemo } from 'react'
import { ArrowRight, Sparkles, Headphones } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import { RaiwaveLogo } from './RaiwaveLogo'

const NAME_STORAGE_KEY = 'raiwave_user_name'
const ONBOARDING_KEY = 'raiwave_onboarding_completed'
const GREETING_COUNTER_KEY = 'raiwave_greeting_rotation'

const OBSIDIAN_SCENES = [
  {
    name: 'Violet Nebula',
    bgImage:
      'radial-gradient(circle at 50% 22%, rgba(139, 92, 246, 0.30) 0%, rgba(15, 17, 26, 0.96) 54%, #08090F 100%)',
    orbPrimary: 'bg-[#8B5CF6]/20',
    orbSecondary: 'bg-[#6366F1]/15',
  },
  {
    name: 'Cosmic Cyan Veil',
    bgImage:
      'radial-gradient(circle at 30% 25%, rgba(99, 102, 241, 0.28) 0%, rgba(6, 182, 212, 0.12) 38%, #08090F 100%)',
    orbPrimary: 'bg-[#6366F1]/20',
    orbSecondary: 'bg-[#06B6D4]/15',
  },
  {
    name: 'Obsidian Horizon',
    bgImage:
      'radial-gradient(circle at 70% 20%, rgba(167, 139, 250, 0.25) 0%, rgba(17, 15, 32, 0.96) 52%, #08090F 100%)',
    orbPrimary: 'bg-[#A78BFA]/20',
    orbSecondary: 'bg-[#8B5CF6]/15',
  },
  {
    name: 'Midnight Pulse',
    bgImage:
      'radial-gradient(circle at 50% 75%, rgba(139, 92, 246, 0.24) 0%, rgba(15, 17, 26, 0.96) 58%, #08090F 100%)',
    orbPrimary: 'bg-[#7C3AED]/20',
    orbSecondary: 'bg-[#4F46E5]/15',
  },
]

function getTimeBucket(): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 21) return 'evening'
  return 'night'
}

function getNextRotationSeed(): number {
  try {
    const raw = Number(localStorage.getItem(GREETING_COUNTER_KEY) || '0')
    const rotation = Number.isFinite(raw) ? raw : 0
    localStorage.setItem(GREETING_COUNTER_KEY, String((rotation + 1) % 1000))
    return rotation
  } catch {
    return new Date().getMinutes()
  }
}

function pickPersonalizedGreeting(name: string, rotation: number): { headline: string; subline: string } {
  const cleanName = name.trim()

  if (!cleanName) {
    const universalGreetings = [
      {
        headline: 'Feel every frequency.',
        subline: 'Your dark obsidian soundstage is tuned and ready.',
      },
      {
        headline: 'Your world of music awaits.',
        subline: 'Atmospheric sound, personal mixes, and seamless flow.',
      },
      {
        headline: 'Step into pure sound.',
        subline: 'Curated playlists, offline vault, and deep listening.',
      },
      {
        headline: 'Tonight belongs to sound.',
        subline: 'Discover global tracks, artist radios, and synced lyrics.',
      },
    ]
    return universalGreetings[rotation % universalGreetings.length]
  }

  const bucket = getTimeBucket()
  const pool: Record<'morning' | 'afternoon' | 'evening' | 'night', Array<{ headline: string; subline: string }>> = {
    morning: [
      {
        headline: `Welcome to your world of music, ${cleanName}.`,
        subline: 'Good morning — let fresh frequencies set your rhythm today.',
      },
      {
        headline: `Hey ${cleanName}, your soundtrack is waiting.`,
        subline: 'Clear morning melodies queued up for focus and flow.',
      },
      {
        headline: `Your music journey continues, ${cleanName}.`,
        subline: 'Start the morning with tracks shaped by your taste.',
      },
    ],
    afternoon: [
      {
        headline: `Hey ${cleanName}, your soundtrack is waiting.`,
        subline: 'Step back into your midday mixes and saved favorites.',
      },
      {
        headline: `Welcome to your world of music, ${cleanName}.`,
        subline: 'Your personal picks and global stations are ready.',
      },
      {
        headline: `Your music journey continues, ${cleanName}.`,
        subline: 'Handpicked mixes shaped dynamically by what you love.',
      },
    ],
    evening: [
      {
        headline: `Good evening, ${cleanName}. Let's find your vibe.`,
        subline: 'Settle into atmospheric soundscapes and personal favorites.',
      },
      {
        headline: `Tonight belongs to you, ${cleanName}.`,
        subline: 'Slow rhythms, obsidian acoustics, and zero clutter.',
      },
      {
        headline: `Welcome to your world of music, ${cleanName}.`,
        subline: 'Unwind with tracks curated around your listening rhythm.',
      },
    ],
    night: [
      {
        headline: `Tonight belongs to you, ${cleanName}.`,
        subline: 'Step into the late-night soundstage at your own pace.',
      },
      {
        headline: `Hey ${cleanName}, your soundtrack is waiting.`,
        subline: 'Quiet hours sound deeper on RAIWAVE.',
      },
      {
        headline: `Your music journey continues, ${cleanName}.`,
        subline: 'Soft acoustics, offline vault, and midnight mixes await.',
      },
    ],
  }

  const options = pool[bucket]
  return options[rotation % options.length]
}

export const WelcomeScreen: React.FC = () => {
  const { userProfile, updateUserProfile, appMode } = usePlayer()
  const [visible, setVisible] = useState<boolean>(() => appMode === 'player')
  const [isLeaving, setIsLeaving] = useState<boolean>(false)
  const [nameInput, setNameInput] = useState<string>('')
  const [rotationSeed] = useState<number>(() => getNextRotationSeed())

  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    try {
      const done =
        localStorage.getItem(ONBOARDING_KEY) === 'true' ||
        localStorage.getItem('raiwave_welcomed') === 'true'
      const existingName = (localStorage.getItem(NAME_STORAGE_KEY) || '').trim()
      return done || Boolean(existingName)
    } catch {
      return false
    }
  })

  const effectiveName = useMemo(() => {
    try {
      return (userProfile.name || localStorage.getItem(NAME_STORAGE_KEY) || '').trim()
    } catch {
      return (userProfile.name || '').trim()
    }
  }, [userProfile.name])

  const scene = OBSIDIAN_SCENES[rotationSeed % OBSIDIAN_SCENES.length]

  const greeting = useMemo(() => {
    return pickPersonalizedGreeting(effectiveName, rotationSeed)
  }, [effectiveName, rotationSeed])

  const dismissScreen = () => {
    if (isLeaving) return
    setIsLeaving(true)
    window.setTimeout(() => {
      setVisible(false)
    }, 280)
  }

  // Returning user greeting transitions smoothly after 1.9s, or immediately on Enter/Escape/Space/Tap
  useEffect(() => {
    if (!visible || !hasCompletedOnboarding) return
    const timer = window.setTimeout(() => {
      dismissScreen()
    }, 1900)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, hasCompletedOnboarding])

  useEffect(() => {
    if (!visible || !hasCompletedOnboarding) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
        e.preventDefault()
        dismissScreen()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, hasCompletedOnboarding])

  if (!visible || appMode !== 'player') return null

  const completeFirstRun = (chosenName: string) => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    const trimmed = chosenName.trim()
    try {
      if (trimmed) {
        localStorage.setItem(NAME_STORAGE_KEY, trimmed)
      }
      localStorage.setItem(ONBOARDING_KEY, 'true')
      localStorage.setItem('raiwave_welcomed', 'true')
    } catch {
      // Ignore storage failures
    }
    if (trimmed) {
      updateUserProfile({ name: trimmed })
    }
    setHasCompletedOnboarding(true)
    window.setTimeout(() => dismissScreen(), 900)
  }

  return (
    <div
      id="raiwave-welcome-screen"
      onClick={() => {
        if (hasCompletedOnboarding) dismissScreen()
      }}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-between px-5 py-8 sm:py-12 select-none overflow-hidden transition-all duration-300 ${
        isLeaving ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: '#08090F',
        backgroundImage: scene.bgImage,
      }}
    >
      {/* Atmospheric subtle glow orbs & wave ring */}
      <div className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[300px] rounded-full blur-[120px] ${scene.orbPrimary}`} />
      <div className={`pointer-events-none absolute bottom-0 left-1/4 w-[380px] h-[240px] rounded-full blur-[110px] ${scene.orbSecondary}`} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07]">
        <div className="w-[460px] h-[460px] rounded-full border border-[#8B5CF6]" />
      </div>

      {/* Top Indicator */}
      <div className="relative z-10 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-medium text-purple-200/80 tracking-wide">
        <Headphones className="w-3.5 h-3.5 text-[#A78BFA]" />
        <span>RAIWAVE AUDIO EXPERIENCE</span>
      </div>

      {/* Main Center Stage */}
      <div
        className="relative z-10 w-full max-w-md flex flex-col items-center text-center my-auto py-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-7 animate-in fade-in zoom-in-95 duration-500">
          <RaiwaveLogo size="xl" showText={true} />
        </div>

        {!hasCompletedOnboarding ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              completeFirstRun(nameInput)
            }}
            className="w-full bg-[#0F111A]/90 backdrop-blur-xl border border-[#8B5CF6]/25 rounded-3xl p-5 sm:p-7 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_45px_rgba(139,92,246,0.18)] animate-in fade-in slide-in-from-bottom-4 duration-400"
          >
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#A78BFA] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>Personal Soundstage</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-white font-heading tracking-tight mb-2">
              What should we call you?
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mb-5">
              Personalize your welcome greeting and playlists. Stored locally — editable or skippable anytime.
            </p>

            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name..."
              autoFocus={typeof window !== 'undefined' ? window.innerWidth >= 768 : false}
              maxLength={32}
              className="w-full px-4 py-3.5 rounded-2xl bg-[#08090F] border border-white/15 focus:border-[#8B5CF6] focus:outline-none text-white placeholder-white/35 text-sm sm:text-base font-medium transition-colors mb-4"
            />

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-900/40 transition-all active:scale-95 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => completeFirstRun('')}
                className="py-3 px-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white/75 hover:text-white font-medium text-sm transition-colors cursor-pointer"
              >
                Skip
              </button>
            </div>
          </form>
        ) : (
          <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-500 px-2">
            <h1 className="text-2xl sm:text-4xl font-bold text-white font-heading tracking-tight leading-tight">
              {greeting.headline}
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1]/80 max-w-sm mx-auto leading-relaxed">
              {greeting.subline}
            </p>

            <div className="pt-4 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={dismissScreen}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs sm:text-sm font-semibold text-white transition-all active:scale-95 cursor-pointer"
              >
                <span>Enter Player</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A78BFA]" />
              </button>
              <p className="text-[10px] font-mono tracking-[0.22em] text-white/45 uppercase">
                PRESS ENTER TO ENTER RAIWAVE
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Developer Credit strictly separate from personal greeting */}
      <div className="relative z-10 text-center">
        <p className="text-[11px] font-medium tracking-wide text-white/40">
          Created by Raiyan.
        </p>
      </div>
    </div>
  )
}
