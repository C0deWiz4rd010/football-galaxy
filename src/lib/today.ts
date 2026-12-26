import { competitions } from '@/lib/competitions'
import { sortForTicker } from '@/lib/liveScores'
import { localDayKey } from '@/lib/matches'
import type { CompetitionId, Match, MatchEvent } from '@/services/types'

export const TODAY_FILTERS = ['all', 'live', 'finished', 'favorites'] as const
export type TodayFilter = (typeof TODAY_FILTERS)[number]

export interface Followed {
  teams: ReadonlySet<string>
  matches: ReadonlySet<string>
}

export const isFollowed = (match: Match, followed: Followed) =>
  followed.matches.has(match.id) || followed.teams.has(match.homeTeam.id) || followed.teams.has(match.awayTeam.id)

export function filterMatches(matches: Match[], filter: TodayFilter, followed: Followed): Match[] {
  switch (filter) {
    case 'live':
      return matches.filter((match) => match.status === 'LIVE')
    case 'finished':
      return matches.filter((match) => match.status === 'FINISHED')
    case 'favorites':
      return matches.filter((match) => isFollowed(match, followed))
    default:
      return matches
  }
}

export interface DayGroups {
  favorites: Match[]
  running: Match[]
  leagues: Array<{ leagueId: CompetitionId; matches: Match[] }>
}

/** By kick-off, called-off matches last. */
export function sortByKickoff(matches: Match[]): Match[] {
  const calledOff = (match: Match) => Number(match.status === 'POSTPONED')
  return [...matches].sort((a, b) => calledOff(a) - calledOff(b) || a.utcDate.localeCompare(b.utcDate))
}

/** Splits a day into followed, running and all other matches by competition; each match appears once. */
export function groupDay(matches: Match[], followed: Followed): DayGroups {
  const others = matches.filter((match) => !isFollowed(match, followed))
  const rest = others.filter((match) => match.status !== 'LIVE')
  return {
    favorites: sortForTicker(matches.filter((match) => isFollowed(match, followed))),
    running: sortByKickoff(others.filter((match) => match.status === 'LIVE')),
    leagues: competitions
      .map(({ id }) => ({ leagueId: id, matches: sortByKickoff(rest.filter((match) => match.leagueId === id)) }))
      .filter((group) => group.matches.length > 0),
  }
}

/** The closest days with matches before and after `day`. Called-off matches do not make a match day. */
export function matchDaysAround(matches: Match[], day: string): { previous?: string; next?: string } {
  const days = matches.filter((match) => match.status !== 'POSTPONED').map((match) => localDayKey(match.utcDate)).sort()
  return { previous: days.filter((other) => other < day).pop(), next: days.find((other) => other > day) }
}

/** Matches that kicked off before midnight can still be running in these hours. */
export function isAfterMidnight(now: number): boolean {
  return new Date(now).getHours() < 3
}

/** A running match from an older list: only its kick-off is certain, not score or minute. */
export function withoutLiveScore(match: Match): Match {
  if (match.status !== 'LIVE') return match
  return { ...match, status: 'SCHEDULED', homeScore: undefined, awayScore: undefined, minute: undefined, events: [] }
}

/** The first open match with a fixed time; placeholder times are no kick-off. */
export function firstKickoff(matches: Match[]): Match | undefined {
  return sortByKickoff(matches).find((match) => match.status === 'SCHEDULED' && !match.timeTbd)
}

/** Whole days, hours and minutes, rounded up to the minute; undefined once the time has come. */
export function countdown(utcDate: string, now: number): { days: number; hours: number; minutes: number } | undefined {
  const total = Math.ceil((Date.parse(utcDate) - now) / 60_000)
  if (!(total > 0)) return undefined
  return { days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), minutes: total % 60 }
}

export interface EventLine {
  event: MatchEvent
  minutes: string[]
}

/** Goals and red cards of one side; several goals of a player share a line. */
export function eventLines(events: MatchEvent[], side: MatchEvent['side']): EventLine[] {
  const lines = new Map<string, EventLine>()
  for (const event of events) {
    if (event.side !== side || (event.type !== 'goal' && event.type !== 'red')) continue
    const key = [event.type, event.goalKind, event.playerId ?? event.playerName].join('|')
    const line = lines.get(key) ?? { event, minutes: [] }
    if (event.minute) line.minutes.push(event.minute)
    lines.set(key, line)
  }
  return [...lines.values()]
}
