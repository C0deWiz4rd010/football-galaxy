import { describe, expect, it } from 'vitest'

import type { Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { pairClubs } from './clubMatching'
import { withMatchdays } from './matchdays'

const clubs = (...names: string[]) => names.map((name) => ({ names: [name] }))
const paired = (left: string[], right: string[]) =>
  Object.fromEntries(pairClubs(clubs(...left), clubs(...right)).pairs.map((pair) => [pair.left.names[0], pair.right.names[0]]))

describe('pairClubs', () => {
  it('keeps clubs from the same city apart', () => {
    expect(paired(['Espanyol', 'Barcelona'], ['RCD Espanyol de Barcelona', 'FC Barcelona'])).toEqual({
      Barcelona: 'FC Barcelona',
      Espanyol: 'RCD Espanyol de Barcelona',
    })
    expect(paired(['Paris Saint-Germain', 'Paris FC'], ['Paris FC', 'Paris Saint-Germain FC'])).toEqual({
      'Paris FC': 'Paris FC',
      'Paris Saint-Germain': 'Paris Saint-Germain FC',
    })
  })

  it('matches spelling variants and reports leftovers', () => {
    expect(paired(['FC Cologne', 'Bayern Munich'], ['FC Bayern München', '1. FC Köln'])).toEqual({ 'FC Cologne': '1. FC Köln', 'Bayern Munich': 'FC Bayern München' })
    expect(pairClubs(clubs('Arsenal'), clubs('Chelsea FC')).unmatchedLeft).toHaveLength(1)
  })
})

describe('withMatchdays', () => {
  const home = { ...makeTeam(0), name: 'Barcelona' }
  const away = { ...makeTeam(1), name: 'Espanyol' }
  const match = (id: string, homeTeam: typeof home, awayTeam: typeof home): Match => ({
    id, leagueId: 'la-liga', season: '2026-27', matchday: 0, utcDate: '2026-09-19T14:00:00Z', status: 'SCHEDULED', homeTeam, awayTeam, events: [],
  })

  it('assigns the number by pairing, separately for home and away', () => {
    const index = {
      clubs: [{ id: 'fd-1', names: ['RCD Espanyol de Barcelona'] }, { id: 'fd-2', names: ['FC Barcelona'] }],
      fixtures: [['fd-2', 'fd-1', 4], ['fd-1', 'fd-2', 23]] as Array<[string, string, number]>,
    }
    expect(withMatchdays([match('a', home, away), match('b', away, home)], index).map((item) => item.matchday)).toEqual([4, 23])
  })

  it('leaves matches alone while the numbers are missing', () => {
    expect(withMatchdays([match('a', home, away)], undefined)[0]!.matchday).toBe(0)
  })
})
