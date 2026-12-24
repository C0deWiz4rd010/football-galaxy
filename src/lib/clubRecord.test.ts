import { describe, expect, it } from 'vitest'

import { makeTeam } from '@/test/fixtures'
import type { Match } from '@/services/types'

import { clubResults, recordOf } from './clubRecord'

const [a, b] = [makeTeam(0), makeTeam(1)]
const match = (day: number, home: typeof a, away: typeof a, score?: [number, number]): Match => ({
  id: String(day),
  leagueId: 'premier-league',
  season: '2026-27',
  matchday: day,
  utcDate: `2026-09-${10 + day}T15:00:00Z`,
  status: score ? 'FINISHED' : 'SCHEDULED',
  homeTeam: home,
  awayTeam: away,
  homeScore: score?.[0],
  awayScore: score?.[1],
  events: [],
})
const matches = [match(3, a, b), match(2, b, a, [0, 2]), match(1, a, b, [1, 1])]

describe('club record', () => {
  it('reads results from the side of the club, oldest first, without open matches', () => {
    expect(clubResults(matches, a.id)).toEqual([{ goalsFor: 1, goalsAgainst: 1 }, { goalsFor: 2, goalsAgainst: 0 }])
    expect(clubResults(matches, b.id, 'home')).toEqual([{ goalsFor: 0, goalsAgainst: 2 }])
  })

  it('splits home and away into parts that add up to the whole', () => {
    const [home, away, all] = [recordOf(clubResults(matches, a.id, 'home')), recordOf(clubResults(matches, a.id, 'away')), recordOf(clubResults(matches, a.id))]
    expect(home).toMatchObject({ played: 1, drawn: 1, points: 1 })
    expect(away).toMatchObject({ played: 1, won: 1, points: 3 })
    expect(all.points).toBe(home.points + away.points)
    expect(all.goalsFor).toBe(home.goalsFor + away.goalsFor)
  })
})
