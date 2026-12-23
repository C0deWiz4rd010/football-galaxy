import type { Match } from '@/services/types'

/**
 * Address of a match in the match centre. Only ESPN has the details, so a
 * match from a fallback source (id "fd-…") has no page: undefined.
 */
export function matchPath(match: Pick<Match, 'id' | 'leagueId'>): string | undefined {
  return /^\d+$/.test(match.id) ? `/${match.leagueId}/match/${match.id}` : undefined
}
