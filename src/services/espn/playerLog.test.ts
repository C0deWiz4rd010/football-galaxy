import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchLiveJson, LiveHttpError } from '@/services/net/liveClient'
import striker from '@/test/payloads/espn/player-gamelog.json'
import keeper from '@/test/payloads/espn/player-gamelog-keeper.json'
import previous from '@/test/payloads/espn/previous-season.json'

import { getPlayerLog } from './playerLog'
import { getPreviousSeason } from './previousSeason'

vi.mock('@/services/net/liveClient', async (original) => ({
  ...(await original<object>()),
  fetchLiveJson: vi.fn(),
  fetchedAtOf: () => 5_000,
  wasServedStale: () => false,
}))
const mockedFetch = vi.mocked(fetchLiveJson)
afterEach(() => vi.clearAllMocks())

const lineupOf = (url: string) => keeper.lineups[/events\/(\d+)\//.exec(url)![1] as keyof typeof keeper.lineups]

describe('getPlayerLog', () => {
  it('leaves out matches spent on the bench', async () => {
    mockedFetch.mockImplementation(async (url) => (url.includes('/gamelog') ? keeper.gamelog : lineupOf(url)))
    const { matches, fetchedAt } = await getPlayerLog('bundesliga', 'espn-113733')

    // Nine matches in the squad, two on the pitch.
    expect(Object.keys(keeper.gamelog.events)).toHaveLength(9)
    expect(matches.map((match) => match.matchId)).toEqual(['401884707', '401884718'])
    expect(matches[0]).toMatchObject({ saves: 5, goals: 0, shots: undefined })
    expect(fetchedAt).toBe(5_000)
  })

  it('asks only for rows without any action, and reads the score from the club’s side', async () => {
    mockedFetch.mockImplementation(async (url) => {
      if (url.includes('/gamelog')) return striker
      throw new Error(`unexpected request ${url}`)
    })
    const { matches } = await getPlayerLog('bundesliga', 'espn-1')

    expect(mockedFetch).toHaveBeenCalledTimes(1)
    expect(matches).toHaveLength(12)
    const away = matches.find((match) => match.matchId === '401884740')
    expect(away).toMatchObject({ isHome: false, goalsFor: 2, goalsAgainst: 1, opponent: { name: '1. FSV Mainz 05', leagueId: 'bundesliga' } })
    expect(matches.reduce((sum, match) => sum + match.goals, 0)).toBe(7)
  })

  it('counts a missing line-up entry as bench, but fails when the source does', async () => {
    mockedFetch.mockImplementation(async (url) => {
      if (url.includes('/gamelog')) return keeper.gamelog
      throw new LiveHttpError(404, 'x')
    })
    expect((await getPlayerLog('bundesliga', 'espn-113733')).matches).toHaveLength(2)

    mockedFetch.mockImplementation(async (url) => {
      if (url.includes('/gamelog')) return keeper.gamelog
      throw new LiveHttpError(502, 'x')
    })
    await expect(getPlayerLog('bundesliga', 'espn-113733')).rejects.toThrow()
  })

  it('is empty for a player the feed has no matches of', async () => {
    mockedFetch.mockResolvedValue({ filters: [] })
    expect((await getPlayerLog('bundesliga', 'espn-2')).matches).toEqual([])
  })
})

describe('getPreviousSeason', () => {
  it('has results that add up to the final table', async () => {
    mockedFetch.mockImplementation(async (url) => (url.includes('/standings') ? previous.table : previous.schedule))
    const season = await getPreviousSeason('bundesliga', '132')

    expect(season).toMatchObject({ position: 1, played: 34, points: 89 })
    expect(season!.results).toHaveLength(34)
    const points = season!.results.reduce((sum, { goalsFor, goalsAgainst }) => sum + (goalsFor > goalsAgainst ? 3 : goalsFor === goalsAgainst ? 1 : 0), 0)
    expect(points).toBe(89)
    expect(season!.results.reduce((sum, result) => sum + result.goalsFor, 0)).toBe(122)
  })

  it('is null for a club that was not in the league, without a second request', async () => {
    mockedFetch.mockResolvedValue(previous.table)
    expect(await getPreviousSeason('bundesliga', '999')).toBeNull()
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })
})
