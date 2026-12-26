/** Goals and cards from ESPN's scoreboard, shared by the ticker and the league pages. */
import { z } from 'zod'

import type { MatchEvent } from '@/services/types'

import { espnPlayerId } from './players'

const str = z.string().optional()
const flag = z.boolean().optional()

export const detailSchema = z.object({
  type: z.object({ id: str, text: str }).optional(),
  clock: z.object({ displayValue: str }).optional(),
  team: z.object({ id: str }).optional(),
  scoringPlay: flag,
  redCard: flag,
  yellowCard: flag,
  ownGoal: flag,
  penaltyKick: flag,
  athletesInvolved: z.array(z.object({ id: str, displayName: str })).optional(),
})
export type EspnDetail = z.infer<typeof detailSchema>

function eventType(detail: EspnDetail): MatchEvent['type'] {
  const text = detail.type?.text?.toLowerCase() ?? ''
  if (detail.scoringPlay || text.includes('goal')) return 'goal'
  if (detail.redCard) return 'red'
  if (detail.yellowCard) return 'yellow'
  if (text.includes('substitution')) return 'substitution'
  return 'other'
}

/** ESPN credits an own goal to the team that benefits, so `side` is right for the score. */
export function mapMatchEvents(details: EspnDetail[] | undefined, matchId: string, awayTeamId: string): MatchEvent[] {
  return (details ?? []).map((detail, index) => {
    const athlete = detail.athletesInvolved?.[0]
    const type = eventType(detail)
    return {
      id: `${matchId}-${index}`,
      minute: detail.clock?.displayValue ?? '',
      type,
      side: detail.team?.id && detail.team.id === awayTeamId ? 'away' : 'home',
      playerName: athlete?.displayName ?? '',
      playerId: athlete?.id ? espnPlayerId(athlete.id) : undefined,
      goalKind: type !== 'goal' ? undefined : detail.ownGoal ? 'own' : detail.penaltyKick ? 'penalty' : undefined,
    }
  })
}

/** Why a match ESPN lists as over was not completed. */
export function calledOffReason(statusName: string | undefined): 'postponed' | 'cancelled' | 'abandoned' {
  if (statusName?.includes('ABANDON')) return 'abandoned'
  if (statusName?.includes('CANCEL')) return 'cancelled'
  return 'postponed'
}
