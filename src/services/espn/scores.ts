/**
 * Current scores from ESPN's keyless scoreboard: one request per league and
 * day. Every view that shows a score of today reads this data, so a match can
 * never have two different scores on two pages.
 */
import { localDayKey } from '@/lib/matches'
import { fetchedAtOf, fetchLiveJson, wasServedStale } from '@/services/net/liveClient'

import type { LeagueId, Match } from '../types'

import { SITE, espnSlugByLeague } from './endpoints'
import { mapEvent } from './mapMatch'
import { eventsResponseSchema } from './schemas'

export interface Scores {
  matches: Match[]
  /** When the oldest part left the provider (epoch ms). */
  fetchedAt: number
  servedStale: boolean
}

const HOUR = 3_600_000
/** Kick-offs in the five leagues lie between these UTC hours all year round. */
const FIRST_KICKOFF = 10 * HOUR
const LAST_KICKOFF = 21.5 * HOUR

/**
 * ESPN days (`YYYYMMDD`) that can hold kick-offs of a local calendar day: one
 * in Europe, two where the local day spans two European match days.
 */
export function espnDays(day: string): string[] {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const start = new Date(year, month - 1, date).getTime()
  const end = new Date(year, month - 1, date + 1).getTime()
  return [-1, 0, 1]
    .map((offset) => Date.UTC(year, month - 1, date + offset))
    .filter((utcDay) => utcDay + FIRST_KICKOFF < end && utcDay + LAST_KICKOFF >= start)
    .map((utcDay) => new Date(utcDay).toISOString().slice(0, 10).replaceAll('-', ''))
}

async function loadScores(leagueId: LeagueId, urls: string[]): Promise<Scores> {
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
export async function getDayScores(leagueId: LeagueId, day: string): Promise<Scores> {
  const base = `${SITE}/${espnSlugByLeague[leagueId]}/scoreboard`
  const scores = await loadScores(leagueId, espnDays(day).map((date) => `${base}?dates=${date}`))
  return { ...scores, matches: scores.matches.filter((match) => localDayKey(match.utcDate) === day) }
}

/** The league's most recent match day, for days without matches. */
export function getLatestScores(leagueId: LeagueId): Promise<Scores> {
  return loadScores(leagueId, [`${SITE}/${espnSlugByLeague[leagueId]}/scoreboard`])
}
