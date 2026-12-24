/** A club's league season before the current one: its final row and its results in order. */
import { seasonStartYear } from '@/lib/season'
import { isFinished } from '@/lib/tableScopes'
import { fetchLiveJson } from '@/services/net/liveClient'

import type { LeagueId, PreviousSeason } from '../types'

import { espnSlugByLeague, seasonScheduleUrl, standingsUrl } from './endpoints'
import { statOf } from './league'
import { mapEvent } from './mapMatch'
import { eventsResponseSchema, standingsResponseSchema } from './schemas'

/** Null for clubs that played in another league, such as promoted ones. */
export async function getPreviousSeason(leagueId: LeagueId, teamId: string): Promise<PreviousSeason | null> {
  const slug = espnSlugByLeague[leagueId]
  const year = seasonStartYear() - 1
  const table = standingsResponseSchema.parse(await fetchLiveJson<unknown>(standingsUrl(slug, year)))
  const entries = table.children?.[0]?.standings?.entries ?? []
  if (!entries.length) throw new Error(`ESPN returned no ${year} table for ${leagueId}.`)
  const entry = entries.find((item) => item.team?.id === teamId)
  if (!entry) return null

  const schedule = eventsResponseSchema.parse(await fetchLiveJson<unknown>(seasonScheduleUrl(slug, teamId, year)))
  const results = (schedule.events ?? [])
    .map((event) => mapEvent(event, leagueId))
    .filter((match) => match !== null)
    .filter(isFinished)
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))
    .map((match) => {
      const isHome = match.homeTeam.id === teamId
      return { goalsFor: isHome ? match.homeScore : match.awayScore, goalsAgainst: isHome ? match.awayScore : match.homeScore }
    })
  return {
    label: `${year}/${String((year + 1) % 100).padStart(2, '0')}`,
    position: statOf(entry, 'rank'),
    played: statOf(entry, 'gamesPlayed'),
    points: statOf(entry, 'points'),
    results,
  }
}
