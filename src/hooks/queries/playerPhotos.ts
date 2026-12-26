import { useQuery } from '@tanstack/react-query'

import { loadPlayerPhotos, playerPhotoFrom } from '@/lib/playerPhotos'
import { queryKeys } from '@/services/queryKeys'
import type { LeagueId } from '@/services/types'

export function usePlayerPhoto(playerId: string, leagueId: LeagueId) {
  const { data, isPending } = useQuery({
    queryKey: queryKeys.playerPhotos(leagueId),
    queryFn: () => loadPlayerPhotos(leagueId),
    staleTime: Infinity,
    // Part of the build, so there is nothing to save in the browser.
    meta: { silent: true, persist: false },
  })
  return { photo: playerPhotoFrom(data, playerId), isPending }
}
