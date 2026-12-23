import { describe, expect, it } from 'vitest'

import type { Match, Standing } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { buildTable } from './buildTable'
import { tableImpact } from './tableImpact'

const teams = [0, 1, 2, 3].map((index) => makeTeam(index))
const play = (id: string, day: number, home: number, away: number, score: [number, number]): Match => ({
  id, leagueId: 'premier-league', season: '2026-27', matchday: 1, utcDate: `2026-08-${10 + day}T15:00:00Z`, status: 'FINISHED',
  homeTeam: teams[home]!, awayTeam: teams[away]!, homeScore: score[0], awayScore: score[1], events: [],
})
const matches = [play('a', 0, 0, 1, [1, 0]), play('b', 0, 2, 3, [2, 0]), play('c', 7, 1, 2, [4, 0]), play('d', 8, 0, 3, [0, 0])]
const standingsOf = (played: Match[]): Standing[] =>
  buildTable('premier-league', teams.map((team) => team.id), played.map((match) => ({ homeId: match.homeTeam.id, awayId: match.awayTeam.id, homeScore: match.homeScore!, awayScore: match.awayScore! })))
    .map((row) => ({ ...row, id: row.teamId, leagueId: 'premier-league' as const, team: teams.find((team) => team.id === row.teamId)!, form: [] }))

describe('tableImpact', () => {
  it('compares the table before and after the match, without later results', () => {
    const impact = tableImpact(standingsOf(matches), matches, matches[2]!)!
    expect([impact.home.before.position, impact.home.after.position]).toEqual([3, 1])
    expect([impact.away.before.position, impact.away.after.position]).toEqual([1, 3])
    expect(impact.home.after).toMatchObject({ played: 2, points: 3 })
  })

  it('says nothing when results are missing, on the first day and before kick-off', () => {
    expect(tableImpact(standingsOf(matches), matches.slice(1), matches[2]!)).toBeNull()
    expect(tableImpact(standingsOf(matches), matches, { ...matches[2]!, status: 'SCHEDULED', homeScore: undefined })).toBeNull()
    expect(tableImpact(standingsOf([matches[0]!]), [matches[0]!], matches[0]!)).toBeNull()
  })
})
