/**
 * One match in detail from ESPN's keyless `summary`. The answer is large
 * (~450 KB, mostly news and betting odds), so only the match page asks for it
 * and only the fields below are kept. Betting odds are left out on purpose.
 */
import { z } from 'zod'

import { NotFoundError } from '@/services/errors'
import { fetchedAtOf, fetchLiveJson, LiveHttpError, wasServedStale } from '@/services/net/liveClient'

import type { CompetitionId, Lineup, LineupPlayer, MatchDetails, MatchEvent, MatchStatName, MatchStats, Meeting, TimelineEvent, TimelineKind } from '../types'

import { espnSlugByCompetition, matchSummaryUrl } from './endpoints'
import { cupStageOf, mapEvent, mapTeamOf } from './mapMatch'
import { detailSchema, mapMatchEvents } from './matchEvents'
import { espnPlayerId } from './players'
import { competitionSchema, teamSchema } from './schemas'

const str = z.string().optional()
const flag = z.boolean().optional()

/** Between the line-ups and kick-off ESPN sends `{ didSub: false }`, during and after the match a plain boolean. */
const subSchema = z.union([z.boolean(), z.object({ didSub: flag }).transform(({ didSub }) => didSub ?? false)]).optional()

/** An unreadable part counts as missing, so one odd field never takes the whole match page down. */
const part = <T extends z.ZodType>(name: string, schema: T) =>
  schema.optional().catch(({ error }) => {
    console.warn(`[data] match summary: "${name}" is unreadable`, error)
    return undefined
  })

const participantSchema = z.object({ athlete: z.object({ id: str, displayName: str }).optional() })

/** The header names players as `participants`, the scoreboard as `athletesInvolved`. */
const headerDetailSchema = detailSchema.extend({ participants: z.array(participantSchema).optional() })

const keyEventSchema = z.object({
  id: str,
  type: z.object({ type: str }).optional(),
  clock: z.object({ displayValue: str }).optional(),
  scoringPlay: flag,
  shootout: flag,
  team: z.object({ id: str }).optional(),
  participants: z.array(participantSchema).optional(),
})
type EspnKeyEvent = z.infer<typeof keyEventSchema>

const rosterSchema = z.object({
  homeAway: str,
  formation: str,
  roster: z
    .array(
      z.object({
        starter: flag,
        jersey: str,
        athlete: z.object({ id: str, displayName: str, lastName: str, shortName: str }).optional(),
        position: z.object({ abbreviation: str }).optional(),
        subbedIn: subSchema,
        subbedOut: subSchema,
      }),
    )
    .optional(),
})
type EspnRoster = z.infer<typeof rosterSchema>

const meetingSchema = z.object({
  id: str,
  date: str,
  competitionName: str,
  statusType: z.object({ state: str, completed: flag }).optional(),
  competitors: z.array(z.object({ homeAway: str, score: z.union([z.string(), z.number()]).optional(), team: teamSchema.optional() })).optional(),
})

export const summaryResponseSchema = z.object({
  header: z.object({
    id: str,
    /** `false` while the kick-off time is a placeholder. */
    timeValid: flag,
    /** E.g. "2025-26 UEFA Champions League, Final". */
    season: z.object({ name: str }).optional(),
    league: z.object({ slug: str, midsizeName: str }).optional(),
    competitions: z
      .array(competitionSchema.extend({ date: str, details: z.array(headerDetailSchema).optional() }))
      .optional(),
  }),
  gameInfo: part(
    'gameInfo',
    z.object({
      venue: z.object({ fullName: str, address: z.object({ city: str }).optional() }).optional(),
      attendance: z.number().optional(),
    }),
  ),
  keyEvents: part('keyEvents', z.array(keyEventSchema)),
  rosters: part('rosters', z.array(rosterSchema)),
  boxscore: part(
    'boxscore',
    z.object({
      teams: z.array(z.object({ homeAway: str, statistics: z.array(z.object({ name: str, displayValue: str })).optional() })).optional(),
    }),
  ),
  seasonseries: part('seasonseries', z.array(z.object({ events: z.array(meetingSchema).optional() }))),
})
type EspnSummary = z.infer<typeof summaryResponseSchema>

/** Interruptions and everything ESPN may add later are skipped: they have no text in the app's language. */
function timelineKind(event: EspnKeyEvent, hasExtraTime: boolean): TimelineKind | undefined {
  const type = event.type?.type ?? ''
  if (event.scoringPlay) return 'goal'
  if (type.startsWith('penalty')) return 'penalty-missed'
  if (type.includes('red')) return 'red'
  if (type.includes('yellow')) return 'yellow'
  if (type === 'substitution' || type === 'kickoff' || type === 'halftime') return type
  if (type === 'start-2nd-half') return 'second-half'
  if (type === 'end-regular-time') return hasExtraTime ? undefined : 'full-time'
  if (type === 'start-extra-time') return 'extra-time'
  if (type === 'end-extra-time') return 'full-time'
  if (type === 'start-shootout') return 'shootout'
  return undefined
}

export function mapTimeline(events: EspnKeyEvent[] | undefined, matchId: string, awayTeamId: string): TimelineEvent[] {
  const hasExtraTime = Boolean(events?.some((event) => event.type?.type === 'start-extra-time'))
  return (events ?? []).flatMap((event, index) => {
    const kind = timelineKind(event, hasExtraTime)
    if (!kind || event.shootout) return []
    const playerOf = (position: number) => {
      const athlete = event.participants?.[position]?.athlete
      return athlete?.displayName ? { name: athlete.displayName, ...(athlete.id ? { id: espnPlayerId(athlete.id) } : {}) } : undefined
    }
    const type = event.type?.type ?? ''
    return [
      {
        id: event.id ?? `${matchId}-t${index}`,
        kind,
        minute: event.clock?.displayValue ?? '',
        // As in the scoreboard, an own goal carries the team that benefits.
        side: event.team?.id ? (event.team.id === awayTeamId ? 'away' : 'home') : undefined,
        player: playerOf(0),
        related: playerOf(1),
        ...(kind === 'goal' && type.startsWith('own-goal') ? { goalKind: 'own' as const } : {}),
        ...(kind === 'goal' && type.startsWith('penalty') ? { goalKind: 'penalty' as const } : {}),
      },
    ]
  })
}

/** Goals and cards in the shape the scoreboard delivers, for the shared score views. */
function toMatchEvents(timeline: TimelineEvent[]): MatchEvent[] {
  return timeline.flatMap(({ id, kind, minute, side, player, goalKind }) =>
    side && (kind === 'goal' || kind === 'yellow' || kind === 'red')
      ? [{ id, minute, type: kind, side, playerName: player?.name ?? '', ...(player?.id ? { playerId: player.id } : {}), ...(goalKind ? { goalKind } : {}) }]
      : [],
  )
}

export function mapLineup(raw: EspnRoster | undefined): Lineup | undefined {
  const players = (raw?.roster ?? []).flatMap((entry): LineupPlayer[] => {
    const { athlete } = entry
    if (!athlete?.id || !athlete.displayName) return []
    return [
      {
        id: espnPlayerId(athlete.id),
        name: athlete.displayName,
        shortName: athlete.lastName || athlete.displayName,
        number: entry.jersey,
        position: entry.position?.abbreviation,
        starter: entry.starter ?? false,
        subbedIn: entry.subbedIn ?? false,
        subbedOut: entry.subbedOut ?? false,
      },
    ]
  })
  // Before the line-ups are out ESPN lists the clubs without players.
  if (!players.some((player) => player.starter)) return undefined
  return { formation: raw?.formation, starters: players.filter((player) => player.starter), bench: players.filter((player) => !player.starter) }
}

const STAT_NAMES: Record<MatchStatName, string> = {
  possession: 'possessionPct',
  shots: 'totalShots',
  shotsOnTarget: 'shotsOnTarget',
  passes: 'totalPasses',
  accuratePasses: 'accuratePasses',
  corners: 'wonCorners',
  fouls: 'foulsCommitted',
  offsides: 'offsides',
  saves: 'saves',
}

export function mapStats(boxscore: EspnSummary['boxscore']): MatchStats | undefined {
  const valuesOf = (side: string) => {
    const statistics = boxscore?.teams?.find((team) => team.homeAway === side)?.statistics ?? []
    return new Map(statistics.map((stat) => [stat.name, stat.displayValue?.trim() ? Number(stat.displayValue) : Number.NaN]))
  }
  const home = valuesOf('home')
  const away = valuesOf('away')
  const stats: MatchStats = {}
  for (const [name, feedName] of Object.entries(STAT_NAMES) as Array<[MatchStatName, string]>) {
    const pair = { home: home.get(feedName) ?? Number.NaN, away: away.get(feedName) ?? Number.NaN }
    // One side alone cannot be compared.
    if (Number.isFinite(pair.home) && Number.isFinite(pair.away)) stats[name] = pair
  }
  // 0 % for both means that nobody has counted, not a match without the ball.
  if (stats.possession && stats.possession.home + stats.possession.away === 0) delete stats.possession
  return Object.keys(stats).length ? stats : undefined
}

function mapMeetings(raw: EspnSummary['seasonseries'], leagueId: CompetitionId, matchId: string): Meeting[] {
  return (raw ?? [])
    .flatMap((series) => series.events ?? [])
    .flatMap((event): Meeting[] => {
      const sideOf = (side: string) => event.competitors?.find((item) => item.homeAway === side)
      const home = sideOf('home')
      const away = sideOf('away')
      const homeTeam = home?.team ? mapTeamOf(home.team, leagueId) : null
      const awayTeam = away?.team ? mapTeamOf(away.team, leagueId) : null
      const homeScore = Number(home?.score ?? Number.NaN)
      const awayScore = Number(away?.score ?? Number.NaN)
      const played = event.statusType?.state === 'post' && event.statusType.completed !== false
      if (!event.id || event.id === matchId || !event.date || !homeTeam || !awayTeam || !played || !Number.isFinite(homeScore) || !Number.isFinite(awayScore)) return []
      return [{ id: event.id, utcDate: event.date, competition: event.competitionName, homeTeam, awayTeam, homeScore, awayScore }]
    })
    .sort((a, b) => b.utcDate.localeCompare(a.utcDate))
}

/** ESPN answers with the match whatever league the address names. */
const isFromLeague = (header: EspnSummary['header'], leagueId: CompetitionId) => {
  const slug = header.league?.slug ?? header.league?.midsizeName?.toLowerCase()
  return !slug || slug === espnSlugByCompetition[leagueId]
}

export function mapSummary(raw: unknown, leagueId: CompetitionId, matchId: string): Omit<MatchDetails, 'fetchedAt' | 'servedStale'> {
  const { header, gameInfo, keyEvents, rosters, boxscore, seasonseries } = summaryResponseSchema.parse(raw)
  const competition = header.competitions?.[0]
  const match = competition
    ? mapEvent({ id: header.id ?? matchId, date: competition.date, season: { slug: cupStageOf(header.season?.name?.split(',').pop()) }, competitions: [{ ...competition, timeValid: header.timeValid, details: undefined, venue: gameInfo?.venue }] }, leagueId)
    : null
  if (!match || !isFromLeague(header, leagueId)) throw new NotFoundError(`Match "${matchId}" not found in ${leagueId}.`)

  const timeline = mapTimeline(keyEvents, match.id, match.awayTeam.id)
  const started = match.status === 'LIVE' || match.status === 'FINISHED'
  return {
    match: { ...match, events: timeline.length ? toMatchEvents(timeline) : headerEvents(competition?.details, match.id, match.awayTeam.id) },
    city: gameInfo?.venue?.address?.city,
    // 0 stands for "not reported yet".
    attendance: started && gameInfo?.attendance ? gameInfo.attendance : undefined,
    timeline,
    lineups: {
      home: mapLineup(rosters?.find((roster) => roster.homeAway === 'home')),
      away: mapLineup(rosters?.find((roster) => roster.homeAway === 'away')),
    },
    // Before kick-off ESPN fills the same field with season totals.
    stats: started ? mapStats(boxscore) : undefined,
    meetings: mapMeetings(seasonseries, leagueId, match.id),
  }
}

/** The header repeats goals and red cards; used while the event list is missing. */
function headerEvents(details: Array<z.infer<typeof headerDetailSchema>> | undefined, matchId: string, awayTeamId: string): MatchEvent[] {
  return mapMatchEvents(
    details?.map((detail) => ({ ...detail, athletesInvolved: detail.participants?.flatMap(({ athlete }) => athlete ?? []) })),
    matchId,
    awayTeamId,
  )
}

export async function getMatchDetails(leagueId: CompetitionId, matchId: string): Promise<MatchDetails> {
  const notFound = () => new NotFoundError(`Match "${matchId}" not found in ${leagueId}.`)
  if (!/^\d+$/.test(matchId)) throw notFound()
  const url = matchSummaryUrl(espnSlugByCompetition[leagueId], matchId)
  const raw = await fetchLiveJson<unknown>(url).catch((error: unknown) => {
    // ESPN answers unknown ids with 404 or, for impossible ones, 400.
    throw error instanceof LiveHttpError && (error.status === 404 || error.status === 400) ? notFound() : error
  })
  return { ...mapSummary(raw, leagueId, matchId), fetchedAt: fetchedAtOf(url), servedStale: wasServedStale(url) }
}
