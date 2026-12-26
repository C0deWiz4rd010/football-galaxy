import { describe, expect, it } from 'vitest'

import type { LeagueId, Match, Standing } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { buildTable, type TableResult } from './buildTable'
import { localDayKey, splitMatches } from './matches'
import { tableMismatches } from './tableConsistency'

const result = (homeId: string, awayId: string, homeScore: number, awayScore: number): TableResult => ({ homeId, awayId, homeScore, awayScore })
const order = (league: LeagueId, results: TableResult[]) => buildTable(league, ['a', 'b', 'c'], results).map((row) => row.teamId)

describe('buildTable', () => {
  it('adds up results and lists clubs without a match', () => {
    const [first, second, third] = buildTable('bundesliga', ['a', 'b', 'c'], [result('a', 'b', 2, 1)])
    expect(first).toMatchObject({ teamId: 'a', position: 1, played: 1, won: 1, points: 3, goalDifference: 1 })
    expect(second).toMatchObject({ teamId: 'c', played: 0, points: 0 })
    expect(third).toMatchObject({ teamId: 'b', lost: 1, goalsAgainst: 2 })
  })

  // a and b finish level on points; a wins the direct comparison, b has the better goal difference.
  const level = [result('a', 'b', 1, 0), result('b', 'a', 0, 0), result('b', 'c', 5, 0), result('c', 'a', 1, 0)]

  it('ranks by head-to-head in Spain and Italy, by goal difference elsewhere', () => {
    expect(order('la-liga', level)[0]).toBe('a')
    expect(order('serie-a', level)[0]).toBe('a')
    for (const league of ['premier-league', 'bundesliga', 'ligue-1'] as const) expect(order(league, level)[0]).toBe('b')
  })

  it('ignores head-to-head until both games are played', () => {
    const halfway = [result('a', 'b', 1, 0), result('b', 'c', 5, 0)]
    expect(order('la-liga', halfway)[0]).toBe('b')
  })

  it('subtracts deducted points', () => {
    const rows = buildTable('serie-a', ['a', 'b'], [result('a', 'b', 1, 0)], { deductions: new Map([['a', 4]]) })
    expect(rows.map((row) => [row.teamId, row.points])).toEqual([['b', 0], ['a', -1]])
  })
})

const match = (id: string, status: Match['status'], utcDate: string): Match => ({
  id, leagueId: 'bundesliga', season: '2026-27', matchday: 0, utcDate, status, homeTeam: makeTeam(0), awayTeam: makeTeam(1),
  homeScore: status === 'FINISHED' ? 1 : undefined, awayScore: status === 'FINISHED' ? 0 : undefined, events: [],
})

describe('tableMismatches', () => {
  const standing = (index: number, won: number): Standing => ({
    id: String(index), leagueId: 'bundesliga', position: index + 1, team: makeTeam(index), played: 1, won, drawn: 0, lost: 1 - won,
    goalsFor: won, goalsAgainst: 1 - won, goalDifference: won ? 1 : -1, points: won * 3, form: [],
  })
  const table = [standing(0, 1), standing(1, 0)]

  it('is silent when table and results agree', () => {
    expect(tableMismatches(table, [match('1', 'FINISHED', '2026-09-01T18:00Z')])).toEqual([])
  })

  it('names the clubs whose latest result is not in the table yet', () => {
    const matches = [match('1', 'FINISHED', '2026-09-01T18:00Z'), match('2', 'FINISHED', '2026-09-08T18:00Z')]
    expect(tableMismatches(table, matches)).toHaveLength(2)
  })

  it('accepts a table that already includes a running match', () => {
    const running: Match = { ...match('1', 'LIVE', '2026-09-01T18:00Z'), homeScore: 1, awayScore: 0 }
    expect(tableMismatches(table, [running])).toEqual([])
  })

  it('does not compare sources with different club ids', () => {
    const foreign = table.map((row) => ({ ...row, team: { ...row.team, id: `fd-${row.team.id}` } }))
    expect(tableMismatches(foreign, [match('1', 'FINISHED', '2026-09-01T18:00Z')])).toEqual([])
  })
})

describe('splitMatches', () => {
  it('puts the next match first, the latest result first, and postponed games apart', () => {
    const split = splitMatches([
      match('late', 'SCHEDULED', '2027-05-20T18:00Z'),
      match('next', 'SCHEDULED', '2027-01-10T18:00Z'),
      match('old', 'FINISHED', '2026-09-01T18:00Z'),
      match('new', 'FINISHED', '2026-12-20T18:00Z'),
      match('off', 'POSTPONED', '2026-12-13T18:00Z'),
    ])
    expect(split.upcoming.map((item) => item.id)).toEqual(['next', 'late'])
    expect(split.results.map((item) => item.id)).toEqual(['new', 'old'])
    expect(split.calledOff.map((item) => item.id)).toEqual(['off'])
  })

  it('uses the local calendar day', () => {
    const local = new Date(2026, 11, 26, 0, 30)
    expect(localDayKey(local.toISOString())).toBe('2026-12-26')
  })
})
