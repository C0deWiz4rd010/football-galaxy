import { describe, expect, it } from 'vitest'

import type { LeagueId, Match, MatchEvent } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { countdown, eventLines, filterMatches, firstKickoff, groupDay, isAfterMidnight, matchDaysAround, withoutLiveScore } from './today'

const match = (id: string, status: Match['status'], extra: Partial<Match> = {}, leagueId: LeagueId = 'premier-league'): Match => ({
  id, leagueId, season: '2026-27', matchday: 0, utcDate: '2026-12-26T15:00:00Z', status,
  homeTeam: makeTeam(0, leagueId), awayTeam: makeTeam(1, leagueId), events: [], ...extra,
})
const followed = (teams: string[] = [], matches: string[] = []) => ({ teams: new Set(teams), matches: new Set(matches) })
const ids = (matches: Match[]) => matches.map((item) => item.id)

describe('groupDay', () => {
  const club = { homeTeam: makeTeam(7) }
  const day = [
    match('club-live', 'LIVE', club),
    match('live', 'LIVE'),
    match('off', 'POSTPONED', { utcDate: '2026-12-26T12:00:00Z' }),
    match('late', 'SCHEDULED', { utcDate: '2026-12-26T20:00:00Z' }),
    match('early', 'FINISHED', { utcDate: '2026-12-26T12:30:00Z' }),
    match('starred', 'SCHEDULED', {}, 'bundesliga'),
    match('ger', 'SCHEDULED', {}, 'bundesliga'),
  ]

  it('lists every match exactly once: followed, running, then by league', () => {
    const groups = groupDay(day, followed(['107'], ['starred']))
    expect(ids(groups.favorites)).toEqual(['club-live', 'starred'])
    expect(ids(groups.running)).toEqual(['live'])
    expect(groups.leagues.map((group) => [group.leagueId, ids(group.matches)])).toEqual([
      ['premier-league', ['early', 'late', 'off']],
      ['bundesliga', ['ger']],
    ])
  })

  it('filters by state and by followed clubs and matches', () => {
    const mine = followed(['107'], ['starred'])
    expect(ids(filterMatches(day, 'live', mine))).toEqual(['club-live', 'live'])
    expect(ids(filterMatches(day, 'finished', mine))).toEqual(['early'])
    expect(ids(filterMatches(day, 'favorites', mine))).toEqual(['club-live', 'starred'])
    expect(filterMatches(day, 'all', mine)).toHaveLength(day.length)
  })
})

it('finds the match days around a day, ignoring called-off matches', () => {
  const at = (id: string, date: string, status: Match['status'] = 'SCHEDULED') => match(id, status, { utcDate: `${date}T15:00:00Z` })
  const matches = [at('a', '2026-12-18', 'FINISHED'), at('b', '2026-12-20', 'FINISHED'), at('c', '2026-12-23', 'POSTPONED'), at('d', '2027-01-02'), at('e', '2026-12-26')]
  expect(matchDaysAround(matches, '2026-12-22')).toEqual({ previous: '2026-12-20', next: '2026-12-26' })
  expect(matchDaysAround([], '2026-12-22')).toEqual({ previous: undefined, next: undefined })
})

it('knows the hours in which a match of yesterday can still run', () => {
  expect([0, 2, 3, 23].map((hour) => isAfterMidnight(new Date(2026, 11, 26, hour, 59).getTime()))).toEqual([true, true, false, false])
})

it('keeps only the kick-off of a running match from an older list', () => {
  const live = withoutLiveScore(match('live', 'LIVE', { homeScore: 1, awayScore: 0, minute: "30'" }))
  expect(live).toMatchObject({ status: 'SCHEDULED', homeScore: undefined, awayScore: undefined, minute: undefined })
  const finished = match('done', 'FINISHED', { homeScore: 1, awayScore: 0 })
  expect(withoutLiveScore(finished)).toBe(finished)
})

it('never counts down to a placeholder time', () => {
  const tbd = match('tbd', 'SCHEDULED', { utcDate: '2026-12-26T10:00:00Z', timeTbd: true })
  expect(firstKickoff([tbd])).toBeUndefined()
  expect(firstKickoff([tbd, match('fixed', 'SCHEDULED')])?.id).toBe('fixed')
  const now = Date.parse('2026-12-24T12:30:30Z')
  expect(countdown('2026-12-26T15:00:00Z', now)).toEqual({ days: 2, hours: 2, minutes: 30 })
  expect(countdown('2026-12-24T12:30:00Z', now)).toBeUndefined()
})

it('puts several goals of a player on one line, penalties apart', () => {
  const event = (id: string, minute: string, extra: Partial<MatchEvent> = {}): MatchEvent => ({ id, minute, type: 'goal', side: 'home', playerId: 'p', playerName: 'Kane', ...extra })
  const events = [event('1', "12'"), event('2', "30'", { goalKind: 'penalty' }), event('3', "45'+2'"), event('4', "50'", { type: 'yellow' }), event('5', "60'", { type: 'red', side: 'away' })]
  expect(eventLines(events, 'home').map((line) => line.minutes)).toEqual([["12'", "45'+2'"], ["30'"]])
  expect(eventLines(events, 'away').map((line) => line.event.type)).toEqual(['red'])
})
