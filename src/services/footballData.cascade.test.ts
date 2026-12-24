import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./espn/league', () => ({ getLeagueSummary: vi.fn(), getMatches: vi.fn(), formFromMatches: vi.fn() }))
vi.mock('./footballDataOrg', () => ({
  getStandings: vi.fn(),
  getTopScorers: vi.fn(async () => []),
  getTopAssists: vi.fn(async () => []),
  getMatches: vi.fn(async () => []),
  standingsFetchedAt: () => 1_000,
}))
vi.mock('./openLigaDb/openLigaDb', () => ({ getStandings: vi.fn(), standingsFetchedAt: () => 2_000 }))

import { NotFoundError } from './errors'
import * as espn from './espn/league'
import { cascade, getLeagueSummary, getMatches } from './footballData'
import * as fdOrg from './footballDataOrg'
import * as openLigaDb from './openLigaDb/openLigaDb'
import type { LeagueSummary, Match, Standing } from './types'

function makeStandings(source: string): Standing[] {
  return [
    {
      id: `${source}-1`,
      leagueId: 'premier-league',
      position: 1,
      team: { id: `${source}-team`, leagueId: 'premier-league', name: `${source} FC`, shortName: source, crest: '' },
      played: 1,
      won: 1,
      drawn: 0,
      lost: 0,
      goalsFor: 2,
      goalsAgainst: 0,
      goalDifference: 2,
      points: 3,
      form: [],
    },
  ]
}

const mockedEspn = vi.mocked(espn.getLeagueSummary)
const mockedFdOrg = vi.mocked(fdOrg.getStandings)
const mockedOpenLiga = vi.mocked(openLigaDb.getStandings)

afterEach(() => {
  vi.clearAllMocks()
})

describe('footballData league cascade', () => {
  it('returns the primary ESPN result when it succeeds', async () => {
    mockedEspn.mockResolvedValue({ standings: makeStandings('espn') } as LeagueSummary)

    const result = await getLeagueSummary({ leagueId: 'premier-league' })

    expect(result.standings[0]?.id).toBe('espn-1')
    expect(mockedFdOrg).not.toHaveBeenCalled()
  })

  it('falls back to football-data.org when ESPN fails', async () => {
    mockedEspn.mockRejectedValue(new Error('espn down'))
    mockedFdOrg.mockResolvedValue(makeStandings('fdorg'))

    const result = await getLeagueSummary({ leagueId: 'premier-league' })

    expect(result.standings[0]?.id).toBe('fdorg-1')
    // The age counts from the provider, not from this call.
    expect(result).toMatchObject({ source: 'football-data.org', lastUpdated: new Date(1_000).toISOString() })
  })

  it('gives fallback matches the ESPN clubs, so club pages find them', async () => {
    const club = (id: string, name: string) => ({ id, leagueId: 'bundesliga' as const, name, shortName: name, crest: '' })
    vi.mocked(espn.getMatches).mockRejectedValue(new Error('espn down'))
    mockedEspn.mockResolvedValue({ teams: [club('122', 'FC Cologne'), club('132', 'Bayern Munich')] } as LeagueSummary)
    vi.mocked(fdOrg.getMatches).mockResolvedValue([{ id: 'fd-9', homeTeam: club('fd-1', '1. FC Köln'), awayTeam: club('fd-5', 'FC Bayern München') } as Match])

    const [match] = await getMatches({ leagueId: 'bundesliga' })
    expect([match?.homeTeam.id, match?.awayTeam.id]).toEqual(['122', '132'])
  })

  it('adds the OpenLigaDB safety net only for the Bundesliga', async () => {
    mockedEspn.mockRejectedValue(new Error('down'))
    mockedFdOrg.mockRejectedValue(new Error('down'))
    mockedOpenLiga.mockResolvedValue(makeStandings('openliga'))

    const summary = await getLeagueSummary({ leagueId: 'bundesliga' })
    expect(summary.standings[0]?.id).toBe('openliga-1')
    expect(summary.unavailable).toEqual(['fixtures', 'leaders'])
    await expect(getLeagueSummary({ leagueId: 'premier-league' })).rejects.toThrow('down')
    expect(mockedOpenLiga).toHaveBeenCalledTimes(1)
  })

  it('throws the last error when every source fails so the UI shows an honest error', async () => {
    mockedEspn.mockRejectedValue(new Error('espn down'))
    mockedFdOrg.mockRejectedValue(new Error('fdorg down'))

    await expect(getLeagueSummary({ leagueId: 'premier-league' })).rejects.toThrow(/fdorg down/)
  })
})

describe('cascade', () => {
  it('stops at a not-found answer instead of asking sources with different ids', async () => {
    const second = vi.fn()
    await expect(cascade([() => Promise.reject(new NotFoundError('gone')), second])).rejects.toBeInstanceOf(NotFoundError)
    expect(second).not.toHaveBeenCalled()
  })
})
