import React, { useEffect, useState } from 'react'
import { Disc3 } from 'lucide-react'
import {
  artworkService,
  isInvalidOrPlaceholderArtworkUrl,
  isYouTubeTombstoneImage,
  markArtworkUrlBroken,
} from '../services/artworkService'
import { getOptimizedArtworkUrl } from '../utils/networkImage'

interface ArtworkImageProps {
  src?: string | null
  title?: string
  artist?: string
  album?: string
  alt: string
  className?: string
  fallbackClassName?: string
  size?: 'thumb' | 'card' | 'hero'
  loading?: 'lazy' | 'eager'
  onResolvedUrl?: (resolvedUrl: string) => void
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  title,
  artist,
  album,
  alt,
  className = 'w-full h-full object-cover',
  fallbackClassName,
  size = 'card',
  loading = 'lazy',
  onResolvedUrl,
}) => {
  const initialInvalid = isInvalidOrPlaceholderArtworkUrl(src)
  const initialOptimized = !initialInvalid && src ? getOptimizedArtworkUrl(src, size) : ''

  const [resolvedUrl, setResolvedUrl] = useState<string>(initialOptimized)
  const [failed, setFailed] = useState<boolean>(initialInvalid)

  useEffect(() => {
    const invalid = isInvalidOrPlaceholderArtworkUrl(src)
    const nextUrl = !invalid && src ? getOptimizedArtworkUrl(src, size) : ''
    setResolvedUrl(nextUrl)
    setFailed(invalid)

    if (invalid && title) {
      let active = true
      artworkService
        .resolveTrackArtwork({ title, artist: artist || '', album, currentCoverUrl: src || '', size })
        .then((found) => {
          if (!active) return
          if (found) {
            setResolvedUrl(found)
            setFailed(false)
            onResolvedUrl?.(found)
          }
        })
      return () => {
        active = false
      }
    }
  }, [src, title, artist, album, size, onResolvedUrl])

  const triggerEnrichmentFallback = (badUrl?: string) => {
    if (badUrl) markArtworkUrlBroken(badUrl)
    setFailed(true)

    if (title) {
      artworkService
        .resolveTrackArtwork({
          title,
          artist: artist || '',
          album,
          currentCoverUrl: '',
          size,
        })
        .then((found) => {
          if (found && found !== badUrl) {
            setResolvedUrl(found)
            setFailed(false)
            onResolvedUrl?.(found)
          }
        })
    }
  }

  if (failed || !resolvedUrl) {
    const initial = (title || artist || 'R').trim().charAt(0).toUpperCase() || 'R'
    return (
      <div
        aria-label={alt}
        className={
          fallbackClassName ||
          'w-full h-full bg-gradient-to-br from-[#1C1438] via-[#121626] to-[#0B0D14] flex flex-col items-center justify-center relative overflow-hidden select-none border border-white/5'
        }
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(139,92,246,0.28),transparent_65%)] pointer-events-none" />
        <Disc3 className="w-[38%] h-[38%] text-[#A78BFA]/75 relative z-10" />
        <span className="mt-0.5 text-[9px] font-black tracking-widest text-white/40 uppercase relative z-10">
          {initial}
        </span>
      </div>
    )
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      loading={loading}
      className={className}
      onLoad={(e) => {
        if (isYouTubeTombstoneImage(e.currentTarget, resolvedUrl)) {
          triggerEnrichmentFallback(resolvedUrl)
        }
      }}
      onError={() => {
        triggerEnrichmentFallback(resolvedUrl)
      }}
    />
  )
}
