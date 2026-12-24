import { describe, expect, it } from 'vitest'

import type { Match, Standing } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { seasonJourney } from './seasonJourney'
import { decodeTips, encodeTips, goalOutlook, openMatches, seasonGoals, simulatedTable, validTips } from './simulation'
import { availableScopes, clubMatches, scopedStandings } from './tableScopes'

const match = (id: string, home: number, away: number, score: [number, number] | null, utcDate: string, matchday = 0): Match => ({
  id, leagueId: 'premier-league', season: '2026-27', matchday, utcDate, status: score ? 'FINISHED' : 'SCHEDULED',
  homeTeam: makeTeam(home), awayTeam: makeTeam(away), homeScore: score?.[0], awayScore: score?.[1], events: [],
})
const row = (index: number, points = 0, played = 0): Standing => ({
  id: `${index}`, leagueId: 'premier-league', position: index + 1, team: makeTeam(index), played, won: 0, drawn: 0, lost: 0,
  goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points, form: [],
})
const names = (rows: Array<{ team: { shortName: string } }>) => rows.map((item) => item.team.shortName)
const table = [row(0), row(1), row(2)]

describe('scopedStandings', () => {
  const matches = [match('1', 0, 1, [2, 0], '2026-08-15T14:00Z', 1), match('2', 1, 0, [3, 0], '2026-09-15T14:00Z', 4), match('3', 1, 2, null, '2026-10-15T14:00Z', 5)]

  it('counts only one side of a match in the home and away tables', () => {
    const home = scopedStandings(table, matches, 'home')
    expect(names(home)).toEqual(['TC2', 'TC1', 'TC3'])
    expect(home[0]).toMatchObject({ position: 1, played: 1, points: 3, goalsFor: 3, goalsAgainst: 0 })
    expect(scopedStandings(table, matches, 'away').every((item) => item.points === 0)).toBe(true)
  })

  it('splits the season at the middle', () => {
    expect(names(scopedStandings(table, matches, 'first'))[0]).toBe('TC1')
    expect(names(scopedStandings(table, matches, 'second'))[0]).toBe('TC2')
  })

  it('takes the last five results of each club', () => {
    const many = Array.from({ length: 6 }, (_, index) => match(`${index}`, 0, 1, index ? [1, 0] : [0, 9], `2026-08-1${index}T14:00Z`))
    const [first, , last] = scopedStandings(table, many, 'last5')
    expect(first).toMatchObject({ played: 5, points: 15, goalsAgainst: 0 })
    expect(last).toMatchObject({ played: 5, points: 0 })
  })

  it('offers only what the data supports', () => {
    expect(availableScopes(table, undefined)).toEqual(['total'])
    expect(availableScopes(table, [match('1', 0, 1, [1, 0], '2026-08-15T14:00Z')])).toEqual(['total'])
    const all = [...matches.slice(0, 1), matches[2]!]
    expect(availableScopes(table, all)).toEqual(['total', 'home', 'away', 'last5', 'first'])
    expect(availableScopes(table, matches)).toContain('second')
  })

  it('lists the latest result and the next match first', () => {
    const { last, next } = clubMatches(matches, makeTeam(1).id)
    expect(last.map((item) => item.id)).toEqual(['2', '1'])
    expect(next.map((item) => item.id)).toEqual(['3'])
  })
})

describe('seasonJourney', () => {
  const matches = [
    match('1', 0, 1, [1, 0], '2026-08-15T14:00Z', 1),
    // Clubs outside the table: they only make round 1 big enough to have a main date.
    match('1b', 7, 8, [1, 0], '2026-08-15T16:00Z', 1),
    match('2', 1, 2, [4, 0], '2026-08-22T14:00Z', 2),
    match('late', 2, 0, [2, 0], '2026-08-28T14:00Z', 1),
    match('3', 2, 1, [0, 0], '2026-08-29T14:00Z', 3),
    match('4', 0, 2, null, '2026-09-05T14:00Z', 4),
  ]

  it('counts a made-up match from the day it was played and names it', () => {
    const steps = seasonJourney(table, matches)!
    expect(steps.map((step) => step.matchday)).toEqual([1, 2, 3])
    expect(steps[1]!.table.find((item) => item.teamId === makeTeam(0).id)).toMatchObject({ played: 1, points: 3 })
    expect(steps[2]!.table.find((item) => item.teamId === makeTeam(0).id)).toMatchObject({ played: 2, points: 3 })
    expect(steps.map((step) => step.catchUps.map((item) => item.id))).toEqual([[], [], ['late']])
  })

  it('has nothing to show before the first result or with foreign ids', () => {
    expect(seasonJourney(table, [match('4', 0, 2, null, '2026-09-05T14:00Z')])).toBeNull()
    expect(seasonJourney([row(12)], matches)).toBeNull()
  })
})

describe('simulation', () => {
  const matches = [match('401', 0, 1, [1, 0], '2026-08-15T14:00Z'), match('402', 1, 2, null, '2026-08-22T14:00Z'), match('403', 2, 0, null, '2026-08-29T14:00Z')]

  it('adds the entered results to the real ones', () => {
    const rows = simulatedTable(table, matches, { 402: [0, 5], 401: [0, 9] })!
    expect(rows.map((item) => [item.teamId, item.points])).toEqual([[makeTeam(2).id, 3], [makeTeam(0).id, 3], [makeTeam(1).id, 0]])
  })

  it('survives the trip through a link and drops nonsense', () => {
    const tips = { 402: [2, 1], 403: [0, 10] } as Record<string, [number, number]>
    expect(decodeTips(encodeTips(tips))).toEqual(tips)
    expect(decodeTips('x.y_<b>_..._zz.100.1')).toEqual({})
    const open = openMatches(matches)
    expect(validTips({ 401: [1, 1], 402: [1, 99], 403: [1, 1], 999: [1, 1] }, open)).toEqual({ 403: [1, 1] })
    expect(validTips('broken', open)).toEqual({})
  })

  it('leaves out an old entry of a match that was replayed under a new id', () => {
    const replay = [{ ...match('1', 0, 1, null, '2026-08-15T14:00Z'), status: 'POSTPONED' as const }, match('2', 0, 1, [1, 1], '2026-09-15T14:00Z')]
    expect(openMatches(replay)).toEqual([])
    const both = [replay[0]!, match('2', 0, 1, null, '2026-09-15T14:00Z')]
    expect(openMatches(both).map((item) => item.id)).toEqual(['2'])
  })
})

describe('goalOutlook', () => {
  const id = (index: number) => makeTeam(index).id

  it('only calls a goal safe or impossible when the points prove it', () => {
    // Three clubs, four matches each.
    const late = [row(0, 9, 3), row(1, 5, 3), row(2, 1, 3)]
    expect(goalOutlook(late, [], id(0), 1)).toMatchObject({ state: 'safe' })
    expect(goalOutlook(late, [], id(1), 1)).toMatchObject({ state: 'impossible', remaining: 1 })
    expect(goalOutlook(late, [], id(1), 2)).toMatchObject({ state: 'safe' })
  })

  it('leaves equal points open because the tiebreaker decides', () => {
    const level = [row(0, 6, 3), row(1, 3, 3), row(2, 0, 4)]
    expect(goalOutlook(level, [], id(0), 1)).toEqual({ state: 'open', remaining: 1, pointsNeeded: 1 })
    expect(goalOutlook(level, [], id(1), 1)).toEqual({ state: 'open', remaining: 1, pointsNeeded: undefined })
  })

  it('counts the points a rival loses against the club itself', () => {
    const close = [row(0, 6, 3), row(1, 5, 3), row(2, 0, 4)]
    const direct = [match('1', 0, 1, null, '2027-05-20T14:00Z')]
    expect(goalOutlook(close, direct, id(1), 1)).toEqual({ state: 'open', remaining: 1, pointsNeeded: 3 })
  })

  it('reads the goals from the zones', () => {
    const zones: Record<number, string> = { 1: 'ucl', 2: 'uel', 5: 'playoff', 6: 'rel' }
    expect(seasonGoals(6, (position) => zones[position])).toEqual([{ key: 'title', places: 1 }, { key: 'europe', places: 2 }, { key: 'survival', places: 4 }])
    expect(seasonGoals(6, () => undefined)).toEqual([{ key: 'title', places: 1 }])
  })
})
