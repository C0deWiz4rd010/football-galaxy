import axe from 'axe-core'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { matchDetailsQuery } from '@/hooks/queries/match'
import { localDayKey } from '@/lib/matches'
import { NotFoundError } from '@/services/errors'
import { queryKeys } from '@/services/queryKeys'
import type { Match, MatchDetails } from '@/services/types'
import finished from '@/test/payloads/espn/match-summary.json'
import scheduled from '@/test/payloads/espn/match-summary-scheduled.json'
import { renderRoute } from '@/test/renderWithProviders'

import MatchDetail from './MatchDetail'

vi.mock('@/services/footballData', () => ({
  getLeagueSummary: vi.fn(async () => ({ standings: [] })),
  getMatches: vi.fn(async () => []),
  getMatchdays: vi.fn(async () => ({ clubs: [], fixtures: [] })),
  forgetLeague: vi.fn(),
  withRecentForm: (standings: unknown) => standings,
}))
vi.mock('@/services/espn/cups', () => ({ getCupTable: vi.fn(async () => ({ standings: [], fetchedAt: Date.now(), servedStale: false })), getClubCupMatches: vi.fn(async () => []), getCupMatches: vi.fn(async () => []), getLeagueClubIds: vi.fn(async () => []) }))
vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(), getMonthScores: vi.fn() }))
vi.mock('@/services/espn/match', async (original) => ({ ...(await original<object>()), getMatchDetails: vi.fn() }))

const { getMatchDetails, mapSummary } = await import('@/services/espn/match')
const { getDayScores } = await import('@/services/espn/scores')
const { getMatches } = await import('@/services/footballData')
const mockedDetails = vi.mocked(getMatchDetails)

const detailsOf = (raw: { header: { id: string } }, change: Partial<Match> = {}): MatchDetails => {
  const mapped = mapSummary(raw, 'premier-league', raw.header.id)
  return { ...mapped, match: { ...mapped.match, ...change }, fetchedAt: Date.now(), servedStale: false }
}
const done = detailsOf(finished)
const ahead = detailsOf(scheduled, { utcDate: new Date(Date.now() + 50 * 3_600_000).toISOString() })
const scores = (matches: Match[] = [], fetchedAt = Date.now()) => ({ matches, fetchedAt, servedStale: false })
const open = (details: MatchDetails, search = '') =>
  renderRoute(<MatchDetail />, { path: '/:leagueId/match/:matchId', url: `/premier-league/match/${details.match.id}${search}` })
const violations = async (container: HTMLElement) =>
  (await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((violation) => violation.id)

beforeEach(() => {
  localStorage.clear()
  vi.mocked(getDayScores).mockResolvedValue(scores())
  vi.mocked(getMatches).mockResolvedValue([])
})
afterEach(() => vi.clearAllMocks())

describe('a finished match', () => {
  beforeEach(() => void mockedDetails.mockResolvedValue(done))

  it('shows score, scorers and the course, without accessibility violations', async () => {
    const { container } = open(done)
    expect(await screen.findByRole('heading', { name: 'Verlauf' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`${done.match.homeTeam.name} – ${done.match.awayTeam.name}`)
    const final = `${done.match.homeScore}:${done.match.awayScore}`
    expect(screen.getAllByText(final).length).toBeGreaterThan(1)
    expect(screen.queryByRole('button', { name: 'In den Kalender' })).not.toBeInTheDocument()
    expect(await violations(container)).toEqual([])
  })

  it('places both elevens and links the players', async () => {
    const { container } = open(done, '?tab=lineups')
    const home = await screen.findByRole('region', { name: done.match.homeTeam.name })
    const { starters } = done.lineups.home!
    const links = within(home).getAllByRole('link').map((link) => link.getAttribute('href'))
    for (const player of starters) expect(links).toContain(`/premier-league/player/${player.id}`)
    expect(await violations(container)).toEqual([])
  })

  it('lists the eleven when the formation does not fit', async () => {
    mockedDetails.mockResolvedValue({ ...done, lineups: { home: { ...done.lineups.home!, formation: undefined } } })
    open(done, '?tab=lineups')
    expect(await screen.findByRole('heading', { name: 'Startelf' })).toBeInTheDocument()
    expect(screen.getByText('Für dieses Team liegt keine Aufstellung vor.')).toBeInTheDocument()
  })

  it('compares the statistics in a table', async () => {
    const { container } = open(done)
    await userEvent.click(await screen.findByRole('tab', { name: 'Statistik' }))
    const row = (await screen.findByRole('rowheader', { name: 'Ecken' })).closest('tr')!
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([String(done.stats!.corners!.home), String(done.stats!.corners!.away)])
    expect(await violations(container)).toEqual([])
  })
})

it('shows countdown, calendar and earlier meetings before kick-off', async () => {
  mockedDetails.mockResolvedValue(ahead)
  const { container } = open(ahead)
  expect(await screen.findByRole('heading', { name: 'Direkte Duelle' })).toBeInTheDocument()
  expect(screen.getByText(/^Anstoß in 2 T\./)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'In den Kalender' })).toBeInTheDocument()
  expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('Vorschau')
  expect(await violations(container)).toEqual([])
  await userEvent.click(screen.getByRole('tab', { name: 'Aufstellung' }))
  expect(await screen.findByText(/etwa eine Stunde vor dem Anpfiff/)).toBeInTheDocument()
})

it('offers neither countdown nor calendar while the time is open', async () => {
  mockedDetails.mockResolvedValue({ ...ahead, match: { ...ahead.match, timeTbd: true } })
  open(ahead)
  expect(await screen.findByText(/sobald die Anstoßzeit feststeht/)).toBeInTheDocument()
  expect(screen.queryByText(/^Anstoß in/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'In den Kalender' })).not.toBeInTheDocument()
})

it('explains a postponed match', async () => {
  mockedDetails.mockResolvedValue({ ...ahead, match: { ...ahead.match, status: 'POSTPONED', calledOff: 'postponed' } })
  open(ahead)
  expect(await screen.findByText(/Das Spiel ist verlegt/)).toBeInTheDocument()
})

it('tells an unknown match from a failed request', async () => {
  mockedDetails.mockRejectedValue(new NotFoundError('no'))
  const first = open(done)
  expect(await screen.findByText('Spiel nicht gefunden')).toBeInTheDocument()
  first.unmount()
  mockedDetails.mockRejectedValue(new Error('down'))
  open(done)
  expect(await screen.findByRole('alert')).toHaveTextContent('Die Spieldetails konnten nicht geladen werden')
})

it('keeps the head of the page from the season list when the details fail', async () => {
  mockedDetails.mockRejectedValue(new Error('down'))
  vi.mocked(getMatches).mockResolvedValue([done.match])
  open(done)
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(done.match.homeTeam.name)
  expect(await screen.findByRole('button', { name: 'Erneut versuchen' })).toBeInTheDocument()
})

describe('a running match', () => {
  const start = new Date()
  const running = (homeScore: number): Match => ({ ...done.match, status: 'LIVE', minute: "30'", utcDate: start.toISOString(), homeScore, awayScore: 0, events: [] })
  const today = localDayKey(start.toISOString())

  it('shows the score of the day list and announces a goal', async () => {
    const at = Date.now()
    vi.mocked(getDayScores).mockResolvedValue(scores([running(1)], at))
    mockedDetails.mockResolvedValue({ ...done, match: running(0), timeline: [] })
    const { queryClient } = open(done)
    expect(await screen.findByText('1:0')).not.toHaveClass('fg-goal')
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))

    await act(async () => queryClient.setQueryData(queryKeys.scores('premier-league', today), scores([running(2)], at + 15_000)))
    expect(await screen.findByText('2:0')).toHaveClass('fg-goal')
    expect(screen.getByText(new RegExp(`${done.match.homeTeam.name} 2:0`))).toHaveAttribute('aria-live', 'polite')
  })

  it('is polled every 15 seconds, a finished or unknown one is not', () => {
    const interval = (state: object) => {
      const { refetchInterval } = matchDetailsQuery('premier-league', '1')
      return typeof refetchInterval === 'function' ? refetchInterval({ state } as never) : refetchInterval
    }
    expect(interval({ status: 'success', data: { ...done, match: running(1) } })).toBe(15_000)
    expect(interval({ status: 'success', data: done })).toBe(false)
    expect(interval({ status: 'error', error: new NotFoundError('no') })).toBe(false)
    expect(interval({ status: 'error', error: new Error('down') })).toBe(60_000)
  })
})
