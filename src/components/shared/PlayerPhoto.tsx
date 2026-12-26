import { AssetImage } from '@/components/shared/AssetImage'
import { usePlayerPhoto } from '@/hooks/queries/playerPhotos'
import { cn } from '@/lib/utils'
import { createPlayerAvatar, initialsFromName } from '@/lib/visualAssets'
import type { LeagueId } from '@/services/types'

interface PlayerPhotoProps {
  player: { id: string; leagueId: LeagueId; name: string; photo?: string }
  /** Club or league colour of the avatar for players without a photo. */
  color?: string
  size: number
  priority?: boolean
  className?: string
  style?: React.CSSProperties
}

/**
 * Every player picture in the app: the photo, or an avatar with the initials.
 * Decorative: the player's name always stands beside it.
 */
export function PlayerPhoto({ player, color, size, priority, className, style }: PlayerPhotoProps) {
  const { photo, isPending } = usePlayerPhoto(player.id, player.leagueId)
  const box = { width: size, height: size, ...style }
  // Neither a flash of the avatar nor a request that the index makes needless.
  if (isPending) return <span aria-hidden className={cn('inline-block shrink-0 bg-muted', className)} style={box} />
  return (
    <AssetImage
      src={photo?.urls[0]}
      fallbackSrc={[photo?.urls[1], player.photo, createPlayerAvatar(initialsFromName(player.name), color)]}
      alt=""
      width={size}
      height={size}
      priority={priority}
      style={box}
      // Portraits have the face in the upper part.
      className={cn('shrink-0 bg-muted object-cover object-top', className)}
    />
  )
}
