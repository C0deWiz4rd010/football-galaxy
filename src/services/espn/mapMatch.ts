/** Maps ESPN clubs and events to the app's types: the only place that reads a match status or score. */
import clubColors from '@/data/clubColors.json'
import { clubNameOverride } from '@/lib/clubNames'
import { getCompetition, isCupId } from '@/lib/competitions'
import { isLeagueId, leagues } from '@/lib/leagues'
import { currentSeasonId } from '@/lib/season'
import { createTeamCrest } from '@/lib/visualAssets'

import type { Club, CompetitionId, CupRound, CupStage, LeagueId, Match, ScorePair, Team } from '../types'

import { calledOffReason, mapMatchEvents } from './matchEvents'
import type { EspnEvent, EspnTeam } from './schemas'

export function leagueConfig(leagueId: LeagueId) {
  return leagues.find((league) => league.id === leagueId)!
}

const hexColor = (color: string | undefined, fallback?: string) =>
  color ? (color.startsWith('#') ? color : `#${color}`) : fallback

/** The table names no colours; scripts/update-season-data.mjs collects them for the five leagues. */
const knownColors: Partial<Record<string, string[]>> = clubColors

/** `color` is the competition's, for clubs without own colours. */
export function mapClub(raw: EspnTeam, color: string, index = 0): Club | null {
  if (!raw.id) return null
  const override = clubNameOverride(raw.id)
  const name = override?.name ?? raw.displayName ?? raw.name ?? raw.shortDisplayName
  if (!name) return null
  const shortName = override?.abbreviation ?? raw.abbreviation ?? raw.shortDisplayName ?? name.slice(0, 3).toUpperCase()
  const logo = raw.logos?.find((item) => item.href && !item.rel?.includes('dark'))?.href ?? raw.logo
  const crestSources = logo ? [logo] : []
  return {
    id: raw.id,
    espnId: raw.id,
    name,
    shortName,
    crest: crestSources[0] ?? createTeamCrest(shortName, color, '#f4f4f5', index),
    crestSources,
    primaryColor: hexColor(raw.color ?? knownColors[raw.id]?.[0], color),
    secondaryColor: hexColor(raw.alternateColor ?? knownColors[raw.id]?.[1], '#0f172a'),
  }
}

export function mapTeam(raw: EspnTeam, leagueId: LeagueId, index = 0): Team | null {
  const club = mapClub(raw, leagueConfig(leagueId).color, index)
  return club && { ...club, leagueId }
}

/** In a cup the feed does not tell which league a club plays in (see `withClubLeagues`). */
export const mapTeamOf = (raw: EspnTeam, competitionId: CompetitionId): Club | null =>
  isLeagueId(competitionId) ? mapTeam(raw, competitionId) : mapClub(raw, getCompetition(competitionId).color)

const CUP_STAGES: CupStage[] = ['league-phase', 'knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals', 'final']

/** "Round of 16" or "round-of-16" as a round. */
export function cupStageOf(name: string | undefined): CupStage | undefined {
  const slug = name?.trim().toLowerCase().replace(/\s+/g, '-')
  return CUP_STAGES.find((stage) => stage === slug)
}

const pairOf = (home: number | undefined, away: number | undefined): ScorePair | undefined =>
  home === undefined || away === undefined ? undefined : { home, away }

function scoreOf(raw: unknown): number | undefined {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number.isFinite(Number(raw)) ? Number(raw) : undefined
  if (raw && typeof raw === 'object') {
    const { value, displayValue } = raw as { value?: number; displayValue?: string }
    if (typeof value === 'number') return value
    return scoreOf(displayValue)
  }
  return undefined
}

/**
 * With `teamsById` only matches between known clubs count (season lists also
 * carry play-off placeholders); without it the clubs come from the event.
 */
export function mapEvent(event: EspnEvent, leagueId: CompetitionId, teamsById?: Map<string, Team>, { withEvents = false } = {}): Match | null {
  const competition = event.competitions?.[0]
  const competitors = competition?.competitors ?? []
  const home = competitors.find((item) => item.homeAway === 'home')
  const away = competitors.find((item) => item.homeAway === 'away')
  const teamOf = (side: typeof home) =>
    teamsById ? teamsById.get(side?.id ?? side?.team?.id ?? '') : side?.team ? mapTeamOf(side.team, leagueId) : null
  const homeTeam = teamOf(home)
  const awayTeam = teamOf(away)
  if (!event.id || !event.date || !homeTeam || !awayTeam) return null

  const state = competition?.status ?? event.status
  const type = state?.type
  const status: Match['status'] =
    type?.state === 'in'
      ? 'LIVE'
      : type?.state === 'post'
        ? type.completed === false
          ? 'POSTPONED'
          : 'FINISHED'
        : 'SCHEDULED'
  const hasScore = status === 'LIVE' || status === 'FINISHED'
  const shootout = hasScore ? pairOf(home?.shootoutScore, away?.shootoutScore) : undefined
  const leg = competition?.leg?.value
  const cup: CupRound | undefined = isCupId(leagueId)
    ? {
        stage: cupStageOf(event.season?.slug ?? event.seasonType?.name),
        ...(leg === 1 || leg === 2 ? { leg } : {}),
        aggregate: hasScore && leg === 2 ? pairOf(home?.aggregateScore, away?.aggregateScore) : undefined,
      }
    : undefined

  return {
    id: event.id,
    leagueId,
    ...(cup ? { cup } : {}),
    season: currentSeasonId(),
    // 0 = round unknown; ESPN's soccer feeds rarely carry the matchday.
    matchday: event.week?.number ?? 0,
    utcDate: event.date,
    ...(status === 'SCHEDULED' && competition?.timeValid === false ? { timeTbd: true } : {}),
    status,
    ...(status === 'LIVE' ? { minute: type?.name?.includes('HALFTIME') ? 'HT' : (state?.displayClock ?? '') } : {}),
    ...(status === 'POSTPONED' ? { calledOff: calledOffReason(type?.name) } : {}),
    homeTeam,
    awayTeam,
    homeScore: hasScore ? scoreOf(home?.score) : undefined,
    awayScore: hasScore ? scoreOf(away?.score) : undefined,
    ...(shootout ? { shootout } : {}),
    venue: competition?.venue?.fullName ?? competition?.venue?.displayName ?? homeTeam.stadium,
    // Season-wide lists leave the events out: they are not shown there and
    // would bloat the persisted cache.
    events: withEvents ? mapMatchEvents(competition?.details, event.id, awayTeam.id) : [],
  }
}
