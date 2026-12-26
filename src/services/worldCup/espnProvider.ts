/**
 * World Cup 2026 from ESPN's keyless feeds: all 104 matches with goals,
 * shoot-outs, line-ups and statistics, the twelve group tables and the squads.
 *
 * Left out on purpose: the coaches, because ESPN lists people who left years
 * ago. Every response is validated; an unreadable one is an error, not a gap.
 */
import { z } from 'zod'

import { createPromiseCache } from '@/services/net/promiseCache'
import { LiveHttpError, fetchLiveJson } from '@/services/net/liveClient'

import { NotFoundError } from '../errors'
import { matchSummaryUrl, monthScoreboardUrl, SITE, standingsUrl } from '../espn/endpoints'
import { mapLineup, mapStats, mapTimeline, summaryResponseSchema } from '../espn/match'
import { detailSchema } from '../espn/matchEvents'
import { statOf } from '../espn/league'
import { standingsResponseSchema, teamSchema, type EspnTeam } from '../espn/schemas'

import { worldCupTournament } from './tournament'
import type {
  DataQualityMeta,
  WorldCupBracketRound,
  WorldCupDashboard,
  WorldCupDecidedBy,
  WorldCupFixture,
  WorldCupGroupStanding,
  WorldCupMatchStatus,
  WorldCupProvider,
  WorldCupScore,
  WorldCupSquad,
  WorldCupStage,
  WorldCupTeam,
} from './types'

const SLUG = 'fifa.world'
/** The tournament ran from 11 June to 19 July 2026. */
const MONTHS = ['202606', '202607']

const str = z.string().optional()

const eventSchema = z.object({
  id: z.string(),
  date: z.string(),
  season: z.object({ slug: str }).optional(),
  competitions: z
    .array(
      z.object({
        group: z.object({ name: str }).nullish(),
        venue: z.object({ fullName: str }).nullish(),
        status: z.object({ displayClock: str, type: z.object({ name: str, state: str, completed: z.boolean().optional() }) }),
        details: z.array(detailSchema.extend({ shootout: z.boolean().optional() })).optional(),
        competitors: z.array(
          z.object({ homeAway: str, score: str, shootoutScore: z.number().optional(), winner: z.boolean().optional(), team: teamSchema }),
        ),
      }),
    )
    .min(1),
})
const eventsSchema = z.object({ events: z.array(eventSchema) })
export type EspnWorldCupEvent = z.infer<typeof eventSchema>

const groupTablesSchema = z.object({
  children: z.array(standingsResponseSchema.shape.children.unwrap().element.extend({ name: z.string() })),
})

const squadSchema = z.object({
  athletes: z.array(z.object({ id: str, displayName: str, jersey: str, dateOfBirth: str, position: z.object({ name: str }).optional() })),
})

const officialsSchema = z.object({
  gameInfo: z.object({ officials: z.array(z.object({ displayName: str, position: z.object({ name: str }).optional() })).optional() }).optional(),
})

const STAGES: Record<string, WorldCupStage> = {
  'group-stage': 'group',
  'round-of-32': 'round-of-32',
  'round-of-16': 'round-of-16',
  quarterfinals: 'quarter-final',
  semifinals: 'semi-final',
  '3rd-place-match': 'third-place',
  final: 'final',
}
const KNOCKOUT_ORDER: WorldCupStage[] = ['round-of-32', 'round-of-16', 'quarter-final', 'semi-final', 'third-place', 'final']

const quality = (isLive = false): DataQualityMeta => {
  const now = new Date().toISOString()
  return { provider: 'espn', fetchedAt: now, lastUpdated: now, isLive }
}

const groupLetter = (name: string | undefined) => /group ([a-l])$/i.exec(name?.trim() ?? '')?.[1]?.toUpperCase()

function mapTeam(raw: EspnTeam, group?: string): WorldCupTeam {
  const name = raw.displayName ?? raw.name ?? 'TBD'
  return {
    id: raw.id ?? name,
    name,
    code: raw.abbreviation ?? name.slice(0, 3).toUpperCase(),
    country: name,
    flagUrl: raw.logo ?? raw.logos?.[0]?.href,
    group,
    placeholder: !raw.id || name === 'TBD',
  }
}

function statusOf({ name = '', state, completed }: { name?: string; state?: string; completed?: boolean }): WorldCupMatchStatus {
  if (state === 'in') return 'LIVE'
  if (state !== 'post') return 'SCHEDULED'
  return completed === false || /POSTPONED|CANCEL|ABANDON/.test(name) ? 'POSTPONED' : 'FINISHED'
}

/** "45'+2'" is minute 45: stoppage time belongs to its half. */
const minuteOf = (clock: string | undefined) => Number.parseInt(clock ?? '', 10)

export function mapFixture(raw: EspnWorldCupEvent): WorldCupFixture {
  const competition = raw.competitions[0]!
  const home = competition.competitors.find((item) => item.homeAway === 'home')
  const away = competition.competitors.find((item) => item.homeAway === 'away')
  if (!home || !away) throw new Error(`World Cup match ${raw.id} has no two sides.`)
  const group = groupLetter(competition.group?.name)
  const status = statusOf(competition.status.type)
  const started = status === 'LIVE' || status === 'FINISHED'
  const score: WorldCupScore = started ? { home: Number(home.score), away: Number(away.score) } : {}
  const penalties = home.shootoutScore === undefined || away.shootoutScore === undefined ? undefined : { home: home.shootoutScore, away: away.shootoutScore }
  const statusName = competition.status.type.name ?? ''
  const decidedBy: WorldCupDecidedBy = statusName.includes('PEN') ? 'penalties' : statusName.includes('AET') ? 'extra-time' : 'regular'

  // The feed names no scores of the periods, but every goal with its minute.
  const goals = (competition.details ?? []).filter((detail) => detail.scoringPlay && !detail.shootout)
  const goalsBetween = (from: number, to: number): WorldCupScore => {
    const count = (teamId: string | undefined) => goals.filter((goal) => goal.team?.id === teamId && minuteOf(goal.clock?.displayValue) > from && minuteOf(goal.clock?.displayValue) <= to).length
    return { home: count(home.team.id), away: count(away.team.id) }
  }
  const all = goalsBetween(-1, 200)
  const goalsAddUp = status === 'FINISHED' && all.home === score.home && all.away === score.away

  return {
    id: raw.id,
    group,
    stage: STAGES[raw.season?.slug ?? ''] ?? 'unknown',
    utcDate: raw.date,
    status,
    elapsed: status === 'LIVE' ? minuteOf(competition.status.displayClock) || 0 : undefined,
    venue: competition.venue?.fullName,
    homeTeam: mapTeam(home.team, group),
    awayTeam: mapTeam(away.team, group),
    homeScore: score.home,
    awayScore: score.away,
    winner: status !== 'FINISHED' ? undefined : home.winner ? 'home' : away.winner ? 'away' : 'draw',
    decidedBy: status === 'FINISHED' ? decidedBy : undefined,
    penalties,
    scoreBreakdown: goalsAddUp
      ? {
          halftime: goalsBetween(-1, 45),
          regular: goalsBetween(-1, 90),
          extratime: decidedBy === 'regular' ? undefined : goalsBetween(90, 200),
          penalty: penalties,
        }
      : undefined,
    quality: quality(status === 'LIVE'),
  }
}

const fixturesCache = createPromiseCache<'all', WorldCupFixture[]>(30 * 60_000)

/** Shared by all pages: both months together are about 1 MB. */
const getFixtures = (): Promise<WorldCupFixture[]> =>
  fixturesCache.get('all', async () => {
    const months = await Promise.all(MONTHS.map((month) => fetchLiveJson<unknown>(monthScoreboardUrl(SLUG, month))))
    const fixtures = months.flatMap((raw) => eventsSchema.parse(raw).events).map(mapFixture)
    if (!fixtures.length) throw new Error('ESPN returned no World Cup matches.')
    return fixtures.sort((left, right) => left.utcDate.localeCompare(right.utcDate))
  })

/**
 * Third-placed teams are "under watch" until the last group match is over:
 * winners and runners-up enter the round of 32 before the best thirds do.
 */
function qualifiedTeams(fixtures: WorldCupFixture[]): Set<string> | undefined {
  const groupMatches = fixtures.filter((fixture) => fixture.stage === 'group')
  if (!groupMatches.length || groupMatches.some((fixture) => fixture.status !== 'FINISHED')) return undefined
  const ids = fixtures.filter((fixture) => fixture.stage === 'round-of-32').flatMap(({ homeTeam, awayTeam }) => [homeTeam.id, awayTeam.id])
  return ids.length ? new Set(ids) : undefined
}

function hintFor(rank: number, teamId: string, qualified?: Set<string>): WorldCupGroupStanding['qualificationHint'] {
  if (rank <= 2) return 'top-two'
  if (!qualified) return rank === 3 ? 'best-third-watch' : 'pending'
  return qualified.has(teamId) ? 'best-third' : 'eliminated'
}

function groupForm(fixtures: WorldCupFixture[], teamId: string): WorldCupGroupStanding['form'] {
  return fixtures.flatMap((fixture) => {
    const side = fixture.homeTeam.id === teamId ? 'home' : fixture.awayTeam.id === teamId ? 'away' : undefined
    if (!side || fixture.stage !== 'group' || fixture.status !== 'FINISHED') return []
    return [fixture.winner === 'draw' ? 'D' : fixture.winner === side ? 'W' : 'L']
  })
}

async function getGroups(): Promise<WorldCupGroupStanding[]> {
  const [raw, fixtures] = await Promise.all([fetchLiveJson<unknown>(standingsUrl(SLUG, Number(worldCupTournament.season))), getFixtures()])
  const qualified = qualifiedTeams(fixtures)
  const rows = groupTablesSchema.parse(raw).children.flatMap(({ name, standings }) => {
    const group = groupLetter(name)
    if (!group) return []
    return (standings?.entries ?? []).flatMap((entry): WorldCupGroupStanding[] => {
      if (!entry.team?.id) return []
      const rank = statOf(entry, 'rank')
      return [
        {
          id: `${group}-${entry.team.id}`,
          group,
          rank,
          team: mapTeam(entry.team, group),
          played: statOf(entry, 'gamesPlayed'),
          won: statOf(entry, 'wins'),
          drawn: statOf(entry, 'ties'),
          lost: statOf(entry, 'losses'),
          goalsFor: statOf(entry, 'pointsFor'),
          goalsAgainst: statOf(entry, 'pointsAgainst'),
          goalDifference: statOf(entry, 'pointDifferential'),
          points: statOf(entry, 'points'),
          form: groupForm(fixtures, entry.team.id),
          qualificationHint: hintFor(rank, entry.team.id, qualified),
          quality: quality(),
        },
      ]
    })
  })
  if (!rows.length) throw new Error('ESPN returned no World Cup groups.')
  return rows.sort((left, right) => left.group.localeCompare(right.group) || left.rank - right.rank)
}

const teamsOf = (groups: WorldCupGroupStanding[]) => groups.map(({ team }) => team).sort((left, right) => left.name.localeCompare(right.name))

/** Puts the two matches that lead to a tie next to each other; the feed is ordered by date. */
function inTreeOrder(rounds: Map<WorldCupStage, WorldCupFixture[]>) {
  const tree = KNOCKOUT_ORDER.filter((stage) => stage !== 'third-place')
  for (let index = tree.length - 1; index > 0; index -= 1) {
    const teams = (rounds.get(tree[index]!) ?? []).flatMap(({ homeTeam, awayTeam }) => [homeTeam.id, awayTeam.id])
    const place = ({ homeTeam, awayTeam }: WorldCupFixture) => {
      const found = teams.findIndex((id) => id === homeTeam.id || id === awayTeam.id)
      return found < 0 ? teams.length : found
    }
    rounds.get(tree[index - 1]!)?.sort((left, right) => place(left) - place(right))
  }
}

function bracketOf(fixtures: WorldCupFixture[]): WorldCupBracketRound[] {
  const rounds = new Map(KNOCKOUT_ORDER.map((stage) => [stage, fixtures.filter((fixture) => fixture.stage === stage)]))
  inTreeOrder(rounds)
  return KNOCKOUT_ORDER.flatMap((stage) => {
    const matches = rounds.get(stage)!
    if (!matches.length) return []
    return [{ id: stage, stage, matches: matches.map((match) => ({ ...match, placeholder: Boolean(match.homeTeam.placeholder || match.awayTeam.placeholder) })) }]
  })
}

async function getDashboard(): Promise<WorldCupDashboard> {
  const [fixtures, groups] = await Promise.all([getFixtures(), getGroups()])
  const withStatus = (status: WorldCupMatchStatus) => fixtures.filter((fixture) => fixture.status === status)
  const live = withStatus('LIVE')
  return {
    tournament: { ...worldCupTournament },
    quality: quality(live.length > 0),
    liveMatches: live,
    upcomingMatches: withStatus('SCHEDULED').slice(0, 8),
    recentMatches: withStatus('FINISHED').reverse().slice(0, 8),
    groups,
    teams: teamsOf(groups),
    bracket: bracketOf(fixtures),
  }
}

/** Age on the tournament's opening day — the archive must not age players. */
export function ageAtTournamentStart(dob: string | undefined): number | undefined {
  const birth = new Date(dob ?? '')
  if (Number.isNaN(birth.getTime())) return undefined
  const start = new Date(worldCupTournament.startsAt)
  const hadBirthday =
    start.getUTCMonth() > birth.getUTCMonth() || (start.getUTCMonth() === birth.getUTCMonth() && start.getUTCDate() >= birth.getUTCDate())
  return start.getUTCFullYear() - birth.getUTCFullYear() - (hadBirthday ? 0 : 1)
}

async function getTeam(teamId: string): Promise<{ team: WorldCupTeam; squad: WorldCupSquad; fixtures: WorldCupFixture[] }> {
  const fixtures = (await getFixtures()).filter(({ homeTeam, awayTeam }) => homeTeam.id === teamId || awayTeam.id === teamId)
  const known = fixtures[0] && [fixtures[0].homeTeam, fixtures[0].awayTeam].find((team) => team.id === teamId)
  if (!known) throw new NotFoundError(`World Cup team "${teamId}" not found.`)
  const { athletes } = squadSchema.parse(await fetchLiveJson<unknown>(`${SITE}/${SLUG}/teams/${teamId}/roster`))
  return {
    team: { ...known, group: fixtures.find((fixture) => fixture.group)?.group },
    squad: {
      teamId,
      players: athletes.flatMap((athlete) =>
        athlete.id && athlete.displayName
          ? [{ id: athlete.id, name: athlete.displayName, age: ageAtTournamentStart(athlete.dateOfBirth), number: Number(athlete.jersey) || undefined, position: athlete.position?.name }]
          : [],
      ),
      quality: quality(),
    },
    fixtures,
  }
}

async function getFixture(matchId: string): Promise<WorldCupFixture> {
  const fixture = (await getFixtures()).find(({ id }) => id === matchId)
  if (!fixture) throw new NotFoundError(`World Cup match "${matchId}" not found.`)
  const raw = await fetchLiveJson<unknown>(matchSummaryUrl(SLUG, matchId)).catch((error: unknown) => {
    // The result is known without the details; ESPN has none for this match.
    if (error instanceof LiveHttpError && error.status === 404) return undefined
    throw error
  })
  if (raw === undefined) return fixture
  const { keyEvents, rosters, boxscore } = summaryResponseSchema.parse(raw)
  const officials = officialsSchema.parse(raw).gameInfo?.officials ?? []
  const lineupOf = (side: string) => mapLineup(rosters?.find((roster) => roster.homeAway === side))
  return {
    ...fixture,
    referee: (officials.find((official) => official.position?.name === 'Referee') ?? officials[0])?.displayName,
    details: {
      timeline: mapTimeline(keyEvents, matchId, fixture.awayTeam.id),
      lineups: { home: lineupOf('home'), away: lineupOf('away') },
      stats: mapStats(boxscore),
    },
  }
}

export const espnWorldCupProvider: WorldCupProvider = {
  getDashboard,
  getFixtures,
  getGroups,
  getTeams: async () => teamsOf(await getGroups()),
  getTeam,
  getFixture,
  getBracket: async () => bracketOf(await getFixtures()),
}
