/**
 * European cups from ESPN's keyless feeds. A cup has one table (the league
 * phase of 36 clubs) and rounds; its clubs come from many leagues, so it does
 * not go through the league loader.
 */
import { cupZone } from '@/lib/cups'
import { getCompetition } from '@/lib/competitions'
import { seasonStartYear } from '@/lib/season'
import { fetchedAtOf, fetchLiveJson, wasServedStale } from '@/services/net/liveClient'

import type { CupId, CupStanding, CupTable, LeagueId, Match } from '../types'

import { clubScheduleUrl, espnSlugByCompetition, leagueCoreUrls, monthScoreboardUrl, standingsUrl } from './endpoints'
import { seasonMonths, statOf } from './league'
import { mapClub, mapEvent } from './mapMatch'
import { eventsResponseSchema, standingsResponseSchema, teamsResponseSchema } from './schemas'

export async function getCupTable(cupId: CupId): Promise<CupTable> {
  const url = standingsUrl(espnSlugByCompetition[cupId])
  const entries = standingsResponseSchema.parse(await fetchLiveJson<unknown>(url)).children?.[0]?.standings?.entries ?? []
  const standings = entries.flatMap((entry): CupStanding[] => {
    const club = entry.team && mapClub(entry.team, getCompetition(cupId).color)
    if (!club) return []
    return [
      {
        position: statOf(entry, 'rank'),
        club,
        played: statOf(entry, 'gamesPlayed'),
        won: statOf(entry, 'wins'),
        drawn: statOf(entry, 'ties'),
        lost: statOf(entry, 'losses'),
        goalsFor: statOf(entry, 'pointsFor'),
        goalsAgainst: statOf(entry, 'pointsAgainst'),
        goalDifference: statOf(entry, 'pointDifferential'),
        points: statOf(entry, 'points'),
        zone: cupZone(entry.note?.description),
      },
    ]
  })
  if (!standings.length) throw new Error(`ESPN returned no table for ${cupId}.`)
  return { standings: standings.sort((a, b) => a.position - b.position), fetchedAt: fetchedAtOf(url), servedStale: wasServedStale(url) }
}

const byKickoff = (a: Match, b: Match) => a.utcDate.localeCompare(b.utcDate)

async function loadMatches(cupId: CupId, urls: string[]): Promise<Match[]> {
  const payloads = await Promise.all(urls.map((url) => fetchLiveJson<unknown>(url)))
  const matches = payloads
    .flatMap((raw) => eventsResponseSchema.parse(raw).events ?? [])
    .map((event) => mapEvent(event, cupId))
    .filter((match): match is Match => Boolean(match))
  return [...new Map(matches.map((match) => [match.id, match])).values()].sort(byKickoff)
}

/** Every match of the cup from the league phase (September) to the final (May or June). */
export function getCupMatches(cupId: CupId): Promise<Match[]> {
  const slug = espnSlugByCompetition[cupId]
  return loadMatches(cupId, seasonMonths(seasonStartYear()).slice(2).map((month) => monthScoreboardUrl(slug, month)))
}

/** One club's matches in the cup: two small requests instead of the whole season. */
export function getClubCupMatches(cupId: CupId, clubId: string): Promise<Match[]> {
  const slug = espnSlugByCompetition[cupId]
  return loadMatches(cupId, [clubScheduleUrl(slug, clubId), clubScheduleUrl(slug, clubId, true)])
}

/** Ids of the clubs in a league, to tell which clubs of a cup have pages here. */
export async function getLeagueClubIds(leagueId: LeagueId): Promise<string[]> {
  const raw = await fetchLiveJson<unknown>(leagueCoreUrls(espnSlugByCompetition[leagueId]).teams)
  return (teamsResponseSchema.parse(raw).sports?.[0]?.leagues?.[0]?.teams ?? []).flatMap(({ team }) => team?.id ?? [])
}
