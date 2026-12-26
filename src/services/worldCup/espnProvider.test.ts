import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/net/liveClient', async (original) => ({ ...(await original<typeof import('@/services/net/liveClient')>()), fetchLiveJson: vi.fn() }))

import { winnerSide } from '@/features/world-cup/utils'
import { fetchLiveJson } from '@/services/net/liveClient'
import payload from '@/test/payloads/espn/world-cup.json'

import { ageAtTournamentStart, mapFixture, type EspnWorldCupEvent } from './espnProvider'

const events = payload.events as EspnWorldCupEvent[]
const between = (home: string, away: string) =>
  events.find(({ competitions }) => {
    const code = (side: string) => competitions[0]!.competitors.find((item) => item.homeAway === side)?.team.abbreviation
    return code('home') === home && code('away') === away
  })!

const fetchMock = vi.mocked(fetchLiveJson)
const answer = (june: EspnWorldCupEvent[], july: EspnWorldCupEvent[] = []) =>
  fetchMock.mockImplementation(async (url: string) => (url.includes('/standings') ? payload.standings : { events: url.includes('202606') ? june : july }) as never)

/** The provider keeps the matches in memory, so every test starts with a fresh one. */
let provider: (typeof import('./espnProvider'))['espnWorldCupProvider']
beforeEach(async () => {
  vi.resetModules()
  provider = (await import('./espnProvider')).espnWorldCupProvider
})
afterEach(() => vi.clearAllMocks())

describe('scores of real knockout matches', () => {
  it('keeps the shoot-out out of the match score', () => {
    const fixture = mapFixture(between('GER', 'PAR'))
    expect([fixture.homeScore, fixture.awayScore, fixture.penalties, fixture.decidedBy, fixture.stage]).toEqual([1, 1, { home: 3, away: 4 }, 'penalties', 'round-of-32'])
    expect(winnerSide(fixture)).toBe('away')
    expect(fixture.scoreBreakdown).toEqual({ halftime: { home: 0, away: 1 }, regular: { home: 1, away: 1 }, extratime: { home: 0, away: 0 }, penalty: { home: 3, away: 4 } })
  })

  it('tells goals of extra time from those before', () => {
    const fixture = mapFixture(between('BEL', 'SEN'))
    expect([fixture.homeScore, fixture.awayScore, fixture.decidedBy, fixture.penalties]).toEqual([3, 2, 'extra-time', undefined])
    expect(fixture.scoreBreakdown).toMatchObject({ halftime: { home: 0, away: 1 }, regular: { home: 2, away: 2 }, extratime: { home: 1, away: 0 } })
  })

  it('claims no winner before the final whistle and no periods when goals are missing', () => {
    const raw = structuredClone(between('BEL', 'SEN'))
    raw.competitions[0]!.details = []
    expect(mapFixture(raw).scoreBreakdown).toBeUndefined()
    raw.competitions[0]!.status = { displayClock: "67'", type: { name: 'STATUS_SECOND_HALF', state: 'in', completed: false } }
    expect(mapFixture(raw)).toMatchObject({ status: 'LIVE', elapsed: 67, winner: undefined, decidedBy: undefined })
  })
})

describe('groups', () => {
  it('ranks the group, adds its form and finds the qualified third', async () => {
    answer(events)
    const rows = await provider.getGroups()
    expect(rows.map((row) => [row.group, row.rank, row.team.code, row.points, row.form.length, row.qualificationHint])).toEqual([
      ['A', 1, 'MEX', 9, 3, 'top-two'],
      ['A', 2, 'RSA', 4, 3, 'top-two'],
      // Third and in the feed's note "best 8 advance", but not in the round of 32.
      ['A', 3, 'KOR', 3, 3, 'eliminated'],
      ['A', 4, 'CZE', 1, 3, 'eliminated'],
    ])
    expect(rows[0]!.form).toEqual(['W', 'W', 'W'])
  })

  it('keeps the third "under watch" until the last group match is over', async () => {
    const running = structuredClone(events)
    running.find(({ season }) => season?.slug === 'group-stage')!.competitions[0]!.status.type = { name: 'STATUS_FIRST_HALF', state: 'in', completed: false }
    answer(running)
    expect((await provider.getGroups()).map((row) => row.qualificationHint)).toEqual(['top-two', 'top-two', 'best-third-watch', 'pending'])
  })
})

it('puts matches next to each other when their winners meet', async () => {
  const later = structuredClone(events.find(({ season }) => season?.slug === 'final')!)
  later.season = { slug: 'round-of-16' }
  const sides = later.competitions[0]!.competitors
  sides[0]!.team = between('GER', 'PAR').competitions[0]!.competitors.find((item) => item.winner)!.team
  sides[1]!.team = between('BEL', 'SEN').competitions[0]!.competitors.find((item) => item.winner)!.team
  answer([...events.filter(({ season }) => season?.slug === 'round-of-32'), later])
  const [first] = await provider.getBracket()
  expect(first!.matches).toHaveLength(16)
  expect(new Set(first!.matches.slice(0, 2).map((match) => match.homeTeam?.code))).toEqual(new Set(['GER', 'BEL']))
})

it('fails instead of leaving out a month it cannot read', async () => {
  answer(events, 'broken' as never)
  await expect(provider.getFixtures()).rejects.toThrow()
})

it('reports unknown teams and matches as not found', async () => {
  answer(events)
  await expect(provider.getTeam('1')).rejects.toMatchObject({ notFound: true })
  await expect(provider.getFixture('fd-537415')).rejects.toMatchObject({ notFound: true })
})

it('counts birthdays up to the opening day, not today', () => {
  expect(['2000-06-11', '2000-06-12', 'not a date'].map(ageAtTournamentStart)).toEqual([26, 25, undefined])
})
