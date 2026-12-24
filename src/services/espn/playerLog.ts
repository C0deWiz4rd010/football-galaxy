/**
 * A player's league matches this season from ESPN's keyless gamelog.
 *
 * The gamelog lists every match the player was in the squad for, also those
 * spent on the bench. A row with any action was played; the others are looked
 * up in the match's line-up (about 1 KB each), so "last five appearances"
 * never counts a match the player only watched.
 */
import { z } from 'zod'

import { fetchedAtOf, fetchLiveJson, LiveHttpError, wasServedStale } from '@/services/net/liveClient'

import type { LeagueId, PlayerLog, PlayerMatch } from '../types'

import { espnSlugByLeague, gamelogUrl, lineupEntryUrl } from './endpoints'
import { mapTeam } from './mapMatch'
import { espnAthleteId } from './players'

const str = z.string().optional()

const gamelogSchema = z.object({
  names: z.array(z.string()).optional(),
  events: z
    .record(
      z.string(),
      z.object({
        gameDate: str,
        homeTeamId: str,
        homeTeamScore: str,
        awayTeamScore: str,
        opponent: z.object({ id: str, displayName: str, abbreviation: str, logo: str }).optional(),
        team: z.object({ id: str }).optional(),
      }),
    )
    .optional(),
  seasonTypes: z
    .array(z.object({ categories: z.array(z.object({ events: z.array(z.object({ eventId: z.string(), stats: z.array(z.string()) })).optional() })).optional() }))
    .optional(),
})

const lineupEntrySchema = z.object({ starter: z.boolean().optional(), subbedIn: z.object({ didSub: z.boolean().optional() }).optional() })

async function wasOnThePitch(slug: string, matchId: string, teamId: string, athleteId: string): Promise<boolean> {
  try {
    const entry = lineupEntrySchema.parse(await fetchLiveJson<unknown>(lineupEntryUrl(slug, matchId, teamId, athleteId)))
    return Boolean(entry.starter || entry.subbedIn?.didSub)
  } catch (error) {
    if (error instanceof LiveHttpError && error.status === 404) return false
    throw error
  }
}

export async function getPlayerLog(leagueId: LeagueId, playerId: string): Promise<PlayerLog> {
  const slug = espnSlugByLeague[leagueId]
  const athleteId = espnAthleteId(playerId)
  const url = gamelogUrl(slug, athleteId)
  const { names = [], events = {}, seasonTypes = [] } = gamelogSchema.parse(await fetchLiveJson<unknown>(url))
  const rows = seasonTypes.flatMap((season) => season.categories ?? []).flatMap((category) => category.events ?? [])

  const matches = await Promise.all(
    rows.map(async ({ eventId, stats }): Promise<PlayerMatch | null> => {
      const event = events[eventId]
      const opponent = event?.opponent && mapTeam({ ...event.opponent, id: event.opponent.id }, leagueId)
      const home = Number(event?.homeTeamScore)
      const away = Number(event?.awayTeamScore)
      if (!event?.gameDate || !event.team?.id || !opponent || !event.homeTeamScore || !event.awayTeamScore || !Number.isFinite(home) || !Number.isFinite(away)) return null
      if (!stats.some((value) => Number(value) > 0) && !(await wasOnThePitch(slug, eventId, event.team.id, athleteId))) return null

      const optional = (name: string) => {
        const index = names.indexOf(name)
        const value = Number(stats[index])
        return index >= 0 && Number.isFinite(value) ? value : undefined
      }
      // A missing column is an error of the source, not a zero.
      const required = (name: string) => {
        const value = optional(name)
        if (value === undefined) throw new Error(`ESPN gamelog has no "${name}".`)
        return value
      }
      const isHome = event.homeTeamId === event.team.id
      return {
        matchId: eventId,
        utcDate: new Date(event.gameDate).toISOString(),
        isHome,
        opponent,
        goalsFor: isHome ? home : away,
        goalsAgainst: isHome ? away : home,
        goals: required('totalGoals'),
        assists: required('goalAssists'),
        yellowCards: required('yellowCards'),
        redCards: required('redCards'),
        shots: optional('totalShots'),
        shotsOnTarget: optional('shotsOnTarget'),
        saves: optional('saves'),
      }
    }),
  )
  return {
    matches: matches.filter((match): match is PlayerMatch => Boolean(match)).sort((a, b) => b.utcDate.localeCompare(a.utcDate)),
    fetchedAt: fetchedAtOf(url),
    servedStale: wasServedStale(url),
  }
}
