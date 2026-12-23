/** Maps ESPN clubs and events to the app's types: the only place that reads a match status or score. */
import { clubNameOverride } from '@/lib/clubNames'
import { leagues } from '@/lib/leagues'
import { currentSeasonId } from '@/lib/season'
import { createTeamCrest } from '@/lib/visualAssets'

import type { LeagueId, Match, Team } from '../types'

import { calledOffReason, mapMatchEvents } from './matchEvents'
import type { EspnEvent, EspnTeam } from './schemas'

export function leagueConfig(leagueId: LeagueId) {
  return leagues.find((league) => league.id === leagueId)!
}

const hexColor = (color: string | undefined, fallback?: string) =>
  color ? (color.startsWith('#') ? color : `#${color}`) : fallback

export function mapTeam(raw: EspnTeam, leagueId: LeagueId, index = 0): Team | null {
  if (!raw.id) return null
  const override = clubNameOverride(raw.id)
  const name = override?.name ?? raw.displayName ?? raw.name ?? raw.shortDisplayName
  if (!name) return null
  const league = leagueConfig(leagueId)
  const shortName = override?.abbreviation ?? raw.abbreviation ?? raw.shortDisplayName ?? name.slice(0, 3).toUpperCase()
  const logo = raw.logos?.find((item) => item.href && !item.rel?.includes('dark'))?.href ?? raw.logo
  const crestSources = logo ? [logo] : []
  return {
    id: raw.id,
    espnId: raw.id,
    leagueId,
    name,
    shortName,
    crest: crestSources[0] ?? createTeamCrest(shortName, league.color, '#f4f4f5', index),
    crestSources,
    primaryColor: hexColor(raw.color, league.color),
    secondaryColor: hexColor(raw.alternateColor, '#0f172a'),
  }
}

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
export function mapEvent(event: EspnEvent, leagueId: LeagueId, teamsById?: Map<string, Team>, { withEvents = false } = {}): Match | null {
  const competition = event.competitions?.[0]
  const competitors = competition?.competitors ?? []
  const home = competitors.find((item) => item.homeAway === 'home')
  const away = competitors.find((item) => item.homeAway === 'away')
  const teamOf = (side: typeof home) =>
    teamsById ? teamsById.get(side?.id ?? side?.team?.id ?? '') : side?.team ? mapTeam(side.team, leagueId) : null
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

  return {
    id: event.id,
    leagueId,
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
    venue: competition?.venue?.fullName ?? competition?.venue?.displayName ?? homeTeam.stadium,
    // Season-wide lists leave the events out: they are not shown there and
    // would bloat the persisted cache.
    events: withEvents ? mapMatchEvents(competition?.details, event.id, awayTeam.id) : [],
  }
}
