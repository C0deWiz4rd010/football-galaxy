/**
 * Current scores from ESPN's keyless scoreboard: one request per competition
 * and day. Every view that shows a score of today reads this data, so a match can
 * never have two different scores on two pages. Whole months only tell which
 * days have matches.
 */
import { localDayKey } from '@/lib/matches'
import { fetchedAtOf, fetchLiveJson, wasServedStale } from '@/services/net/liveClient'

import type { CompetitionId, Match } from '../types'

import { dayScoreboardUrl, espnDays, espnSlugByCompetition, monthScoreboardUrl } from './endpoints'
import { mapEvent } from './mapMatch'
import { eventsResponseSchema } from './schemas'

export interface Scores {
  matches: Match[]
  /** When the oldest part left the provider (epoch ms). */
  fetchedAt: number
  servedStale: boolean
}

async function loadScores(leagueId: CompetitionId, urls: string[]): Promise<Scores> {
  const payloads = await Promise.all(urls.map((url) => fetchLiveJson<unknown>(url)))
  const matches = payloads
    .flatMap((raw) => eventsResponseSchema.parse(raw).events ?? [])
    .map((event) => mapEvent(event, leagueId, undefined, { withEvents: true }))
    .filter((match): match is Match => Boolean(match))
  return {
    matches: [...new Map(matches.map((match) => [match.id, match])).values()],
    fetchedAt: Math.min(...urls.map(fetchedAtOf)),
    servedStale: urls.some(wasServedStale),
  }
}

/** All matches of a league on one local calendar day (`YYYY-MM-DD`). */
export async function getDayScores(leagueId: CompetitionId, day: string): Promise<Scores> {
  const scores = await loadScores(leagueId, espnDays(day).map((date) => dayScoreboardUrl(espnSlugByCompetition[leagueId], date)))
  return { ...scores, matches: scores.matches.filter((match) => localDayKey(match.utcDate) === day) }
}

/** All matches of a league in one month (`YYYYMM`). The proxy keeps these for ten minutes: fine for dates, too old for running scores. */
export function getMonthScores(leagueId: CompetitionId, month: string): Promise<Scores> {
  return loadScores(leagueId, [monthScoreboardUrl(espnSlugByCompetition[leagueId], month)])
}
