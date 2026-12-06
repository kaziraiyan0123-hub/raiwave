import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  X,
  User,
  Camera,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Music,
  Heart,
  Clock,
  Sparkles,
} from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import {
  listeningStatsService,
  LISTENING_STATS_EVENT,
} from '../services/listeningStatsService'

const MAX_RAW_UPLOAD_BYTES = 20 * 1024 * 1024 // 20 MB raw mobile camera/gallery limit before downscaling
const MAX_AVATAR_DIMENSION = 256
const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i

function isLikelyImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase()
  if (mime.startsWith('image/')) return true
  if (!mime && IMAGE_EXTENSION_RE.test(file.name || '')) return true
  // Android content providers occasionally omit both extension and mime for gallery URIs
  return mime === ''
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected image file.'))
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : ''
      if (res) resolve(res)
      else reject(new Error('Invalid image file contents.'))
    }
    reader.readAsDataURL(file)
  })
}

async function resizeAvatarToDataUrl(file: File): Promise<string> {
  // Preserve small animated GIFs directly if under 350 KB
  if (file.type === 'image/gif' && file.size <= 350 * 1024) {
    return readFileAsDataUrl(file)
  }

  const objectUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : ''
  const srcUrl = objectUrl || (await readFileAsDataUrl(file))

  return new Promise((resolve, reject) => {
    const img = new Image()
    const cleanup = () => {
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl)
        } catch {}
      }
    }
    img.onerror = async () => {
      cleanup()
      // Fallback via FileReader if blob URL fails in older WebViews
      if (objectUrl) {
        try {
          const dataUrl = await readFileAsDataUrl(file)
          if (dataUrl.startsWith('data:image/')) {
            resolve(dataUrl)
            return
          }
        } catch {}
      }
      reject(new Error('Unsupported or corrupted image file. Try JPG, PNG, or WebP.'))
    }
    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas')
        const maxSide = Math.max(img.width || 1, img.height || 1)
        const scale = Math.min(1, MAX_AVATAR_DIMENSION / maxSide)
        const targetW = Math.max(1, Math.round((img.width || MAX_AVATAR_DIMENSION) * scale))
        const targetH = Math.max(1, Math.round((img.height || MAX_AVATAR_DIMENSION) * scale))
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          cleanup()
          resolve(objectUrl ? await readFileAsDataUrl(file) : srcUrl)
          return
        }
        ctx.drawImage(img, 0, 0, targetW, targetH)
        let output = ''
        try {
          output = canvas.toDataURL('image/webp', 0.86)
        } catch {}
        if (!output || !output.startsWith('data:image/webp')) {
          output = canvas.toDataURL('image/jpeg', 0.88)
        }
        cleanup()
        if (output && output.startsWith('data:image/')) {
          resolve(output)
          return
        }
        resolve(objectUrl ? await readFileAsDataUrl(file) : srcUrl)
      } catch {
        cleanup()
        try {
          resolve(objectUrl ? await readFileAsDataUrl(file) : srcUrl)
        } catch {
          reject(new Error('Failed to process image.'))
        }
      }
    }
    img.src = srcUrl
  })
}

export const ProfileModal: React.FC = () => {
  const {
    userProfile,
    isProfileOpen,
    toggleProfile,
    updateUserProfile,
    likedTrackIds,
    userPlaylists,
    showToast,
  } = usePlayer()

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [name, setName] = useState(userProfile.name || '')
  const [avatarDraft, setAvatarDraft] = useState(userProfile.avatarUrl || '')
  const [isProcessingImage, setIsProcessingImage] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [statsVersion, setStatsVersion] = useState(0)

  useEffect(() => {
    setName(userProfile.name || '')
    setAvatarDraft(userProfile.avatarUrl || '')
  }, [userProfile.name, userProfile.avatarUrl])

  useEffect(() => {
    if (isProfileOpen) {
      setFeedback(null)
    }
  }, [isProfileOpen])

  useEffect(() => {
    const onStats = () => setStatsVersion((v) => v + 1)
    window.addEventListener(LISTENING_STATS_EVENT, onStats)
    return () => window.removeEventListener(LISTENING_STATS_EVENT, onStats)
  }, [])

  const readOnlyStats = useMemo(() => {
    void statsVersion
    const raw = listeningStatsService.getStats()
    const personality = listeningStatsService.getMusicPersonality()
    return {
      minutesListened: Math.round(raw.totalSecondsListened / 60),
      playsStarted: raw.totalPlaysStarted,
      archetype: personality.archetype,
    }
  }, [statsVersion])

  if (!isProfileOpen) return null

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!isLikelyImageFile(file)) {
      setFeedback({
        type: 'error',
        text: 'Please choose an image file (JPG, PNG, WebP, or GIF).',
      })
      return
    }

    if (file.size > MAX_RAW_UPLOAD_BYTES) {
      setFeedback({
        type: 'error',
        text: 'Image file is too large (max 20 MB).',
      })
      return
    }

    setIsProcessingImage(true)
    setFeedback(null)
    try {
      const processedUrl = await resizeAvatarToDataUrl(file)
      setAvatarDraft(processedUrl)
      updateUserProfile({ avatarUrl: processedUrl })
      setFeedback({ type: 'success', text: 'Profile picture updated.' })
      showToast('Profile picture updated')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process image.'
      setFeedback({ type: 'error', text: msg })
    } finally {
      setIsProcessingImage(false)
    }
  }

  const handleRemoveAvatar = () => {
    setAvatarDraft('')
    updateUserProfile({ avatarUrl: '' })
    setFeedback({ type: 'success', text: 'Profile picture removed.' })
    showToast('Profile picture removed')
  }

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setFeedback({ type: 'error', text: 'Display name cannot be empty.' })
      return
    }
    if (cleanName.length > 40) {
      setFeedback({ type: 'error', text: 'Display name must be 40 characters or fewer.' })
      return
    }
    updateUserProfile({ name: cleanName })
    setFeedback({ type: 'success', text: `Saved display name "${cleanName}".` })
    showToast(`Profile saved: ${cleanName}`)
  }

  const initialLetter = (name.trim() || userProfile.name?.trim() || 'R').charAt(0).toUpperCase()

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 select-none"
      onClick={toggleProfile}
      role="dialog"
      aria-modal="true"
      aria-label="Listener Profile"
    >
      <div
        className="bg-[#0F111A] text-white rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] w-full max-w-md overflow-hidden border border-white/10 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-[#141724]">
          <div>
            <h2 className="text-lg font-bold font-heading text-white tracking-tight">Listener Profile</h2>
            <p className="text-[11px] text-[#94A3B8]">Customize how your name and avatar appear in RAIWAVE</p>
          </div>
          <button
            type="button"
            onClick={toggleProfile}
            aria-label="Close Listener Profile"
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto no-scrollbar">
          {/* Option 1: Profile Picture Upload / Replace / Remove */}
          <div className="flex flex-col items-center text-center gap-3.5">
            <div className="relative group">
              {avatarDraft ? (
                <img
                  src={avatarDraft}
                  alt={name.trim() || 'Listener avatar'}
                  onError={() => setAvatarDraft('')}
                  className="w-24 h-24 rounded-full object-cover border-2 border-[#8B5CF6]/70 shadow-xl"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#4F46E5] border-2 border-white/15 flex items-center justify-center shadow-xl">
                  <span className="text-3xl font-black text-white font-heading">{initialLetter}</span>
                </div>
              )}

              <label
                htmlFor="raiwave-avatar-file-input"
                title={avatarDraft ? 'Change profile picture' : 'Upload profile picture'}
                className={`absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-2 border-[#0F111A] flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
                  isProcessingImage ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
              </label>
            </div>

            <div>
              <h3 className="text-lg font-bold text-white font-heading">
                {name.trim() || 'RAIWAVE Listener'}
              </h3>
              <p className="text-[11px] text-[#A78BFA] font-medium mt-0.5">{readOnlyStats.archetype}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <input
                ref={fileInputRef}
                id="raiwave-avatar-file-input"
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                data-testid="profile-avatar-input"
                className="sr-only"
              />
              <label
                htmlFor="raiwave-avatar-file-input"
                className={`px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer ${
                  isProcessingImage ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                {isProcessingImage ? 'Uploading...' : avatarDraft ? 'Change Photo' : 'Upload Photo'}
              </label>
              {avatarDraft && (
                <button
                  type="button"
                  data-testid="profile-remove-avatar"
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-semibold text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#64748B]">Any photo (JPG, PNG, WebP, GIF) • Auto-resized cleanly</p>
          </div>

          {/* Option 2: Display Name Edit & Save */}
          <form onSubmit={handleSaveName} className="space-y-3 pt-2 border-t border-white/10">
            <div>
              <label
                htmlFor="raiwave-display-name-input"
                className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider block mb-1.5"
              >
                Display Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="raiwave-display-name-input"
                  data-testid="profile-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (feedback) setFeedback(null)
                  }}
                  maxLength={40}
                  placeholder="Enter your display name"
                  className="w-full bg-[#161926] border border-white/10 focus:border-[#8B5CF6] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#94A3B8]/40 focus:outline-none transition-colors"
                />
              </div>
            </div>

            {feedback && (
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/25 text-red-300'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="profile-save-btn"
              className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 text-white font-bold text-xs font-heading transition-all active:scale-[0.99] shadow-lg shadow-[#8B5CF6]/20 cursor-pointer"
            >
              Save Display Name
            </button>
          </form>

          {/* Read-Only Listening Activity Summary */}
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Listening Activity (Read-Only)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-[#161926] border border-white/5 text-center">
                <Heart className="w-3.5 h-3.5 mx-auto text-[#A78BFA] mb-1" />
                <span className="text-sm font-black text-white font-heading">{likedTrackIds.length}</span>
                <p className="text-[10px] text-[#94A3B8]">Liked</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161926] border border-white/5 text-center">
                <Music className="w-3.5 h-3.5 mx-auto text-[#06B6D4] mb-1" />
                <span className="text-sm font-black text-white font-heading">{userPlaylists.length}</span>
                <p className="text-[10px] text-[#94A3B8]">Playlists</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161926] border border-white/5 text-center">
                <Clock className="w-3.5 h-3.5 mx-auto text-[#A78BFA] mb-1" />
                <span className="text-sm font-black text-white font-heading">{readOnlyStats.minutesListened}m</span>
                <p className="text-[10px] text-[#94A3B8]">Listened</p>
              </div>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#161926]/70 border border-white/5 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
                Sessions Started
              </span>
              <span className="font-mono font-bold text-white">{readOnlyStats.playsStarted}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
