import React, { useState } from 'react'
import { X, Music } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'

interface CreatePlaylistModalProps {
  isOpen: boolean
  onClose: () => void
}

const PLAYLIST_ACCENTS = [
  { label: 'Obsidian Purple', hex: '#8B5CF6' },
  { label: 'Electric Indigo', hex: '#6366F1' },
  { label: 'Cyan Pulse', hex: '#06B6D4' },
  { label: 'Rose Velvet', hex: '#EC4899' },
  { label: 'Emerald Echo', hex: '#10B981' },
  { label: 'Amber Dusk', hex: '#F59E0B' },
]

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({ isOpen, onClose }) => {
  const { createPlaylist, openPlaylist } = usePlayer()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#8B5CF6')

  if (!isOpen) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    const newPlaylist = createPlaylist(name.trim(), description.trim(), color)
    setName('')
    setDescription('')
    setColor('#8B5CF6')
    onClose()
    openPlaylist(newPlaylist)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#0F111A] text-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="text-xl font-bold font-display text-white">Create New Playlist</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-24 h-24 rounded-2xl border border-white/15 flex flex-col items-center justify-center shadow-inner flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${color}55 0%, #161926 100%)`,
              }}
            >
              <Music className="w-9 h-9 text-white" />
              <span className="text-[10px] mt-1 font-semibold text-white/75">RAIWAVE</span>
            </div>

            <div className="flex-1 flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider block mb-1">
                  Playlist Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Midnight Obsidian Mix"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#161926] border border-white/10 focus:border-[#8B5CF6] focus:outline-none rounded-xl px-3 py-2 text-sm text-white placeholder-[#94A3B8]/60 transition-colors"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Late night melodies and studio vibes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#161926] border border-white/10 focus:border-[#8B5CF6] focus:outline-none rounded-xl px-3 py-1.5 text-xs text-white placeholder-[#94A3B8]/60 resize-none transition-colors"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider block mb-2">
              Theme Accent
            </label>
            <div className="flex items-center gap-2.5">
              {PLAYLIST_ACCENTS.map((accent) => (
                <button
                  key={accent.hex}
                  type="button"
                  onClick={() => setColor(accent.hex)}
                  title={accent.label}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    color === accent.hex ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: accent.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-6 py-2 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:opacity-95 disabled:opacity-40 text-white font-bold text-sm transition-all hover:scale-105 active:scale-95 shadow-lg shadow-[#8B5CF6]/25 font-display cursor-pointer"
            >
              Create Playlist
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
