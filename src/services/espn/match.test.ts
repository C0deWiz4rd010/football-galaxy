import { afterEach, describe, expect, it, vi } from 'vitest'

import { formationRows } from '@/lib/formation'
import { isNotFoundError } from '@/services/errors'
import { fetchLiveJson, LiveHttpError } from '@/services/net/liveClient'
import finished from '@/test/payloads/espn/match-summary.json'
import scheduled from '@/test/payloads/espn/match-summary-scheduled.json'

import { getMatchDetails, mapSummary } from './match'

vi.mock('@/services/net/liveClient', async (original) => ({
  ...(await original<object>()),
  fetchLiveJson: vi.fn(),
  fetchedAtOf: () => 5_000,
  wasServedStale: () => false,
}))
const mockedFetch = vi.mocked(fetchLiveJson)
afterEach(() => vi.clearAllMocks())

const finishedId = finished.header.id
const scheduledId = scheduled.header.id

describe('mapSummary', () => {
  it('maps a finished match: score, goals, line-ups and statistics agree with each other', () => {
    const { match, timeline, lineups, stats } = mapSummary(finished, 'premier-league', finishedId)

    expect(match).toMatchObject({ id: finishedId, status: 'FINISHED', leagueId: 'premier-league' })
    const goals = (side: string) => match.events.filter((event) => event.type === 'goal' && event.side === side).length
    expect([goals('home'), goals('away')]).toEqual([match.homeScore, match.awayScore])
    expect(timeline.at(0)?.kind).toBe('kickoff')
    expect(timeline.some((event) => event.kind === 'substitution' && event.player && event.related)).toBe(true)
    for (const lineup of [lineups.home!, lineups.away!]) {
      expect(lineup.starters).toHaveLength(11)
      expect(formationRows(lineup)?.flat()).toHaveLength(11)
    }
    expect(stats!.possession!.home + stats!.possession!.away).toBeCloseTo(100, 0)
    expect(stats!.passes!.home).toBeGreaterThan(stats!.accuratePasses!.home)
  })

  it('shows the line-ups in the hour before kick-off, when ESPN sends substitutions as objects', () => {
    const early = structuredClone(finished) as unknown as { rosters: Array<{ roster: Array<Record<string, unknown>> }> }
    for (const { roster } of early.rosters) for (const player of roster) Object.assign(player, { subbedIn: { didSub: false }, subbedOut: { didSub: false } })
    const { home, away } = mapSummary(early, 'premier-league', finishedId).lineups
    expect([home?.starters.length, away?.starters.length]).toEqual([11, 11])
    expect([...home!.starters, ...away!.bench].some((player) => player.subbedIn || player.subbedOut)).toBe(false)
  })

  it('keeps the match when one part of the answer is unreadable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const details = mapSummary({ ...finished, rosters: 'soon', gameInfo: { attendance: 'full' } }, 'premier-league', finishedId)
    expect(details.match.status).toBe('FINISHED')
    expect(details.timeline.length).toBeGreaterThan(0)
    expect(details).toMatchObject({ lineups: { home: undefined, away: undefined }, city: undefined })
    expect(warn).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })

  it('shows no season totals, line-ups or score as match data before kick-off', () => {
    const details = mapSummary(scheduled, 'premier-league', scheduledId)
    expect(details.match).toMatchObject({ status: 'SCHEDULED', homeScore: undefined, venue: 'Villa Park' })
    expect(details).toMatchObject({ stats: undefined, attendance: undefined, timeline: [], lineups: { home: undefined, away: undefined }, city: 'Birmingham' })
    expect(details.meetings.length).toBeGreaterThan(0)
    expect(details.meetings.map((meeting) => meeting.utcDate)).toEqual([...details.meetings.map((meeting) => meeting.utcDate)].sort().reverse())
  })

  it('marks an open kick-off time', () => {
    const open = { ...scheduled, header: { ...scheduled.header, timeValid: false } }
    expect(mapSummary(open, 'premier-league', scheduledId).match.timeTbd).toBe(true)
  })

  it('rejects a match of another league', () => {
    const slug = { ...finished, header: { ...finished.header, league: { slug: 'eng.1' } } }
    expect(() => mapSummary(slug, 'bundesliga', finishedId)).toThrow(/not found/)
  })

  it('credits an own goal to the team that benefits', () => {
    const away = finished.header.competitions[0]!.competitors.find((side) => side.homeAway === 'away')!
    const own = { id: 'own', type: { type: 'own-goal' }, clock: { displayValue: "23'" }, scoringPlay: true, team: { id: away.id }, participants: [{ athlete: { id: '7', displayName: 'Unlucky' } }] }
    const { match } = mapSummary({ ...finished, keyEvents: [own] }, 'premier-league', finishedId)
    expect(match.events).toEqual([{ id: 'own', minute: "23'", type: 'goal', side: 'away', playerName: 'Unlucky', playerId: 'espn-7', goalKind: 'own' }])
  })
})

describe('getMatchDetails', () => {
  it('asks for one match and keeps the age of the data', async () => {
    mockedFetch.mockResolvedValue(finished)
    expect(await getMatchDetails('premier-league', finishedId)).toMatchObject({ fetchedAt: 5_000, servedStale: false })
    expect(mockedFetch.mock.calls[0]![0]).toMatch(new RegExp(`eng\\.1/summary\\?event=${finishedId}$`))
  })

  it('tells unknown matches from failed requests', async () => {
    mockedFetch.mockRejectedValueOnce(new LiveHttpError(404, 'espn')).mockRejectedValueOnce(new LiveHttpError(503, 'espn'))
    expect(isNotFoundError(await getMatchDetails('bundesliga', '1').catch((error: unknown) => error))).toBe(true)
    expect(isNotFoundError(await getMatchDetails('bundesliga', '2').catch((error: unknown) => error))).toBe(false)
    expect(isNotFoundError(await getMatchDetails('bundesliga', 'fd-3').catch((error: unknown) => error))).toBe(true)
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  })
})
