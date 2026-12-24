import type { Club, Match } from '@/services/types'

/**
 * Address of a match in the match centre. Only ESPN has the details, so a
 * match from a fallback source (id "fd-…") has no page: undefined.
 */
export function matchPath(match: Pick<Match, 'id' | 'leagueId'>): string | undefined {
  return /^\d+$/.test(match.id) ? `/${match.leagueId}/match/${match.id}` : undefined
}

/** Page of a club; undefined for clubs outside the five leagues, which have none. */
export function clubPath(club: Pick<Club, 'id' | 'leagueId'>): string | undefined {
  return club.leagueId ? `/${club.leagueId}/team/${club.id}` : undefined
}

/** Page of a club's player, which exists for the same clubs. */
export function playerPath(club: Pick<Club, 'leagueId'>, playerId: string): string | undefined {
  return club.leagueId ? `/${club.leagueId}/player/${playerId}` : undefined
}
