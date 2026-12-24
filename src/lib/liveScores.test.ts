import { describe, expect, it } from 'vitest'

import type { Match, Standing } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { currentMatch, dayPollInterval, mergeScores, pollInterval, sortForTicker } from './liveScores'
import { buildLiveTable } from './liveTable'

const NOW = Date.parse('2026-12-26T15:30:00Z')
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString()

const match = (id: string, status: Match['status'], minutes = 0, extra: Partial<Match> = {}): Match => ({
  id, leagueId: 'premier-league', season: '2026-27', matchday: 0, utcDate: at(minutes), status, homeTeam: makeTeam(0), awayTeam: makeTeam(1),
  ...(status === 'LIVE' || status === 'FINISHED' ? { homeScore: 0, awayScore: 0 } : {}), events: [], ...extra,
})

describe('mergeScores', () => {
  it('takes status and score from today, matchday from the season', () => {
    const [merged] = mergeScores([match('1', 'SCHEDULED', 0, { matchday: 18, timeTbd: true })], [match('1', 'LIVE', 0, { homeScore: 2, minute: "30'" })])
    expect(merged).toMatchObject({ status: 'LIVE', homeScore: 2, minute: "30'", matchday: 18 })
    expect(merged!.timeTbd).toBeUndefined()
  })

  it('never turns a finished match back into a running one', () => {
    const final = match('1', 'FINISHED', -120, { homeScore: 3 })
    expect(mergeScores([final], [match('1', 'LIVE', -120, { homeScore: 2 })])).toEqual([final])
  })
})

describe('currentMatch', () => {
  const goal = { id: 'g', minute: "9'", type: 'goal' as const, side: 'home' as const, playerName: 'A' }

  it('shows the score of the day list, with the matchday of the season list', () => {
    const shown = currentMatch(match('1', 'SCHEDULED', -20, { matchday: 18 }), match('1', 'LIVE', -20, { homeScore: 2 }), match('1', 'LIVE', -20, { homeScore: 1, venue: 'Park' }))
    expect(shown).toMatchObject({ status: 'LIVE', homeScore: 2, matchday: 18, venue: 'Park' })
  })

  it('follows the source that is further along', () => {
    const live = match('1', 'LIVE', -120, { homeScore: 1 })
    const final = match('1', 'FINISHED', -120, { homeScore: 2 })
    expect(currentMatch(undefined, live, final)).toMatchObject({ status: 'FINISHED', homeScore: 2 })
    expect(currentMatch(undefined, final, live)).toMatchObject({ status: 'FINISHED', homeScore: 2 })
    expect(currentMatch(final, live, undefined)).toEqual(final)
  })

  it('takes events from the details only when they belong to the same score', () => {
    const scored = match('1', 'LIVE', -20, { homeScore: 1 })
    expect(currentMatch(undefined, scored, { ...scored, events: [goal] })?.events).toEqual([goal])
    expect(currentMatch(undefined, { ...scored, homeScore: 2 }, { ...scored, events: [goal] })?.events).toEqual([])
  })

  it('works with any single source', () => {
    const only = match('1', 'SCHEDULED', 60)
    expect(currentMatch(only, undefined, undefined)).toEqual(only)
    expect(currentMatch(undefined, undefined, only)).toEqual(only)
    expect(currentMatch(undefined, undefined, undefined)).toBeUndefined()
  })
})

describe('pollInterval', () => {
  it('follows the match day', () => {
    expect(pollInterval([match('1', 'FINISHED', -200), match('2', 'LIVE', -20)], NOW)).toBe(15_000)
    expect(pollInterval([match('1', 'SCHEDULED', 10)], NOW)).toBe(30_000)
    // Kick-off is due, the feed has not started the match yet.
    expect(pollInterval([match('1', 'SCHEDULED', -3)], NOW)).toBe(30_000)
    expect(pollInterval([match('1', 'SCHEDULED', 180)], NOW)).toBe(300_000)
    // Wakes up in time for the last quarter of an hour.
    expect(pollInterval([match('1', 'SCHEDULED', 17)], NOW)).toBe(120_000)
    expect(pollInterval([match('1', 'FINISHED', -200), match('2', 'POSTPONED')], NOW)).toBe(false)
    expect(pollInterval([], NOW)).toBe(false)
  })
})

it('polls other days only while a match is running', () => {
  const overdue = match('1', 'SCHEDULED', -24 * 60)
  expect(dayPollInterval([overdue], '2026-12-25', NOW)).toBe(false)
  expect(dayPollInterval([overdue, match('2', 'LIVE', -20)], '2026-12-25', NOW)).toBe(15_000)
  expect(dayPollInterval([match('1', 'SCHEDULED', 10)], '2026-12-26', NOW)).toBe(30_000)
})

it('lists running matches first', () => {
  const sorted = sortForTicker([match('older', 'FINISHED', -400), match('ft', 'FINISHED', -200), match('off', 'POSTPONED'), match('next', 'SCHEDULED', 60), match('live', 'LIVE', -20)])
  expect(sorted.map((item) => item.id)).toEqual(['live', 'next', 'ft', 'older', 'off'])
})

describe('buildLiveTable', () => {
  const row = (index: number, position: number, won: number, lost: number, zone?: Standing['zone']): Standing => ({
    id: String(index), leagueId: 'premier-league', position, team: makeTeam(index), played: won + lost, won, drawn: 0, lost,
    goalsFor: won, goalsAgainst: lost, goalDifference: won - lost, points: won * 3, zone, form: [],
  })
  const game = (id: string, status: Match['status'], home: number, away: number, homeScore: number, awayScore: number, minutes: number) =>
    match(id, status, minutes, { homeTeam: makeTeam(home), awayTeam: makeTeam(away), homeScore, awayScore })
  const DAYS = 24 * 60
  const past = game('1', 'FINISHED', 0, 1, 1, 0, -7 * DAYS)
  const running = game('2', 'LIVE', 1, 0, 3, 0, -30)
  const later = game('3', 'SCHEDULED', 2, 0, 0, 0, 3 * DAYS)
  const official = [row(0, 1, 1, 0, 'ucl'), row(1, 2, 0, 1, 'rel')]

  it('adds running matches, moves clubs and keeps zones on their places', () => {
    const live = buildLiveTable(official, [past, running], NOW)!
    expect(live.standings.map((item) => [item.team.id, item.points, item.zone])).toEqual([['101', 3, 'ucl'], ['100', 3, 'rel']])
    expect(live.movement.get('101')).toBe(1)
    expect(live.movement.get('100')).toBe(-1)
    expect(live.playing.has('100')).toBe(true)
  })

  it('counts a running match once when the feed already includes it', () => {
    const included = [
      { ...row(1, 1, 1, 1, 'ucl'), goalsFor: 3, goalDifference: 2 },
      { ...row(0, 2, 1, 1, 'rel'), goalsAgainst: 3, goalDifference: -2 },
    ]
    const live = buildLiveTable(included, [past, running], NOW)!
    expect(live.standings.map((item) => item.played)).toEqual([2, 2])
    expect([...live.movement.values()]).toEqual([0, 0])
  })

  it('covers the gap between final whistle and official table, then disappears', () => {
    const justFinished = { ...running, status: 'FINISHED' as const }
    expect(buildLiveTable(official, [past, justFinished], NOW)?.standings[0]?.team.id).toBe('101')
    const caughtUp = [{ ...row(1, 1, 1, 1), goalsFor: 3 }, { ...row(0, 2, 1, 1), goalsAgainst: 3 }]
    expect(buildLiveTable(caughtUp, [past, justFinished], NOW)).toBeNull()
  })

  it('stays away when the results do not explain the official table', () => {
    // Club 2's old result is missing in the list: a computed table would be wrong.
    const table = [row(0, 1, 1, 0), row(2, 2, 1, 0), row(1, 3, 0, 1)]
    expect(buildLiveTable(table, [past, running, later], NOW)).toBeNull()
    expect(buildLiveTable(official, [past], NOW)).toBeNull()
  })

  it("leaves a cup winner's European place with the club", () => {
    const table = [row(0, 1, 1, 0, 'ucl'), row(2, 2, 0, 0), row(1, 3, 0, 1, 'uel')]
    const live = buildLiveTable(table, [past, running, later], NOW)!
    expect(live.standings.find((item) => item.team.id === '101')).toMatchObject({ position: 1, zone: 'ucl' })
    const drawn = buildLiveTable(table, [past, { ...running, homeScore: 0 }, later], NOW)!
    expect(drawn.standings.find((item) => item.team.id === '101')?.zone).toBe('uel')
  })
})
