import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/net/liveClient', () => ({ fetchLiveJson: vi.fn(), fetchedAtOf: () => 5_000, wasServedStale: () => false }))

import { fetchLiveJson } from '@/services/net/liveClient'

import { espnDays, getDayScores } from './scores'

const mockedFetch = vi.mocked(fetchLiveJson)
afterEach(() => vi.clearAllMocks())

const event = (id: string, type: object, homeScore: string, date = '2026-12-26T15:00Z', extra: object = {}) => ({
  id,
  date,
  competitions: [
    {
      status: { displayClock: "67'", type },
      competitors: [
        { id: '364', homeAway: 'home', score: homeScore, team: { id: '364', displayName: 'Liverpool', abbreviation: 'LIV' } },
        { id: '368', homeAway: 'away', score: '0', team: { id: '368', displayName: 'Everton', abbreviation: 'EVE' } },
      ],
      ...extra,
    },
  ],
})

describe('getDayScores', () => {
  it('asks for one ESPN day and maps running, open and postponed matches', async () => {
    mockedFetch.mockResolvedValue({
      events: [
        event('live', { state: 'in', name: 'STATUS_SECOND_HALF' }, '1'),
        event('break', { state: 'in', name: 'STATUS_HALFTIME' }, '1'),
        // ESPN reports 0:0 before kick-off and for postponed games.
        event('pre', { state: 'pre' }, '0'),
        event('off', { state: 'post', completed: false, name: 'STATUS_POSTPONED' }, '0'),
        event('other-day', { state: 'pre' }, '0', '2026-12-28T15:00Z'),
      ],
    })
    const { matches, fetchedAt } = await getDayScores('premier-league', '2026-12-26')

    expect(mockedFetch).toHaveBeenCalledTimes(1)
    expect(mockedFetch.mock.calls[0]![0]).toMatch(/eng\.1\/scoreboard\?dates=20261226$/)
    expect(fetchedAt).toBe(5_000)
    expect(matches.map((match) => [match.id, match.status, match.homeScore, match.minute])).toEqual([
      ['live', 'LIVE', 1, "67'"],
      ['break', 'LIVE', 1, 'HT'],
      ['pre', 'SCHEDULED', undefined, undefined],
      ['off', 'POSTPONED', undefined, undefined],
    ])
    expect(matches[0]!.homeTeam).toMatchObject({ id: '364', name: 'Liverpool' })
  })

  it('treats a day without events as empty, but a failure as a failure', async () => {
    mockedFetch.mockResolvedValueOnce({ events: null })
    expect((await getDayScores('bundesliga', '2026-12-24')).matches).toEqual([])
    mockedFetch.mockRejectedValueOnce(new Error('offline'))
    await expect(getDayScores('bundesliga', '2026-12-24')).rejects.toThrow('offline')
  })
})

it('needs a single ESPN day for a European calendar day, also in summer', () => {
  expect(espnDays('2026-12-26')).toEqual(['20261226'])
  expect(espnDays('2027-05-01')).toEqual(['20270501'])
})
