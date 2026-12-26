import { Star } from 'lucide-react'

import type { FollowedMatch } from '@/contexts/FavoritesContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { cn } from '@/lib/utils'

interface FavoriteStarProps {
  kind: 'team' | 'player' | 'match'
  entry: FollowedMatch
  className?: string
}

/** Follows or unfollows a club, player or match in place (44 px target). Never put it inside a link. */
export function FavoriteStar({ kind, entry, className }: FavoriteStarProps) {
  const { t } = useLocale()
  const favorites = useFavorites()
  const active = favorites.isFavorite(kind, entry.id)
  return (
    <button
      type="button"
      onClick={() => favorites.toggle(kind, entry)}
      aria-pressed={active}
      aria-label={t('followEntry', { name: entry.name })}
      title={t(active ? 'removeFavorite' : 'addFavorite')}
      className={cn(
        'fg-press inline-flex size-11 shrink-0 items-center compact:h-8 justify-center rounded-full hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'text-warning-fg' : 'text-muted-foreground/80 hover:text-warning-fg',
        className,
      )}
    >
      <Star className={cn('size-4', active && 'fill-current')} aria-hidden />
    </button>
  )
}
