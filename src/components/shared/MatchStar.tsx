import { useState } from 'react'

import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { useFavorites } from '@/hooks/useFavorites'
import { cn } from '@/lib/utils'
import type { Match } from '@/services/types'

/** Star of a match row. A finished match has nothing left to follow, so it only offers to unfollow. */
export function MatchStar({ match, className }: { match: Match; className?: string }) {
  const favorites = useFavorites()
  // Decided once, so the button does not vanish under the finger that unfollows.
  const [wasFollowed] = useState(() => favorites.isFavorite('match', match.id))
  if (match.status === 'FINISHED' && !wasFollowed && !favorites.isFavorite('match', match.id)) {
    return <span className={cn('size-11 shrink-0', className)} aria-hidden />
  }
  const name = `${match.homeTeam.name} – ${match.awayTeam.name}`
  return <FavoriteStar kind="match" entry={{ id: match.id, leagueId: match.leagueId, name, utcDate: match.utcDate }} className={className} />
}
