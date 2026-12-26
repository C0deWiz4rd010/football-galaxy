import { useState } from 'react'

import { normalizeImageSrc } from '@/lib/visualAssets'
import { HIGH_FETCH_PRIORITY } from '@/lib/fetchPriority'

type AssetImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string
  /**
   * One or more fallback image sources, tried left to right when the
   * preceding one fails. The last entry should be a known-good SVG data URI
   * so the UI never shows a broken-image icon.
   */
  fallbackSrc: string | Array<string | undefined>
  /** Above-the-fold hero image: load eagerly with high fetch priority. */
  priority?: boolean
}

/** ESPN keeps crests and flags at 500 px. Its image service makes a small copy, up to 80 % lighter; the original stays as the next source. */
const smallCopy = (src: string) => src.replace(/^https:\/\/a\.espncdn\.com(\/i\/(?:teamlogos|leaguelogos)\/.+\.png)$/, 'https://a.espncdn.com/combiner/i?img=$1&w=200&h=200')

function buildSourceChain(src: string | undefined, fallback: string | Array<string | undefined>) {
  const chain: string[] = []
  for (const value of [src, ...(Array.isArray(fallback) ? fallback : [fallback])]) {
    const normalized = normalizeImageSrc(value)
    if (normalized && !chain.includes(normalized)) chain.push(...new Set([smallCopy(normalized), normalized]))
  }
  return chain
}

function AssetImageElement({ sources, ...props }: Omit<AssetImageProps, 'src' | 'fallbackSrc' | 'priority'> & { sources: string[] }) {
  const [index, setIndex] = useState(0)
  return (
    <img
      {...props}
      src={sources[index] ?? sources[sources.length - 1]}
      onError={() => setIndex((current) => (current < sources.length - 1 ? current + 1 : current))}
    />
  )
}

/**
 * Remote image with a fallback chain. No fade-in: images paint as soon as
 * they decode (an opacity transition delays LCP and hides images when
 * animations are paused).
 */
export function AssetImage({ src, fallbackSrc, className, priority = false, loading, ...props }: AssetImageProps) {
  const sources = buildSourceChain(src, fallbackSrc)
  if (sources.length === 0) return null

  return (
    <AssetImageElement
      // Restart from the first source whenever the chain changes.
      key={sources.join('|')}
      {...props}
      sources={sources}
      loading={priority ? 'eager' : (loading ?? 'lazy')}
      {...(priority ? HIGH_FETCH_PRIORITY : undefined)}
      decoding={priority ? 'sync' : 'async'}
      className={className}
    />
  )
}
