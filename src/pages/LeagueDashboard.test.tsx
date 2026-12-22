import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Match } from '@/services/types'
import { makeLeagueSummary, makeTeam } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import LeagueDashboard from './LeagueDashboard'

vi.mock('@/services/footballData', () => ({
  getLeagueSummary: vi.fn(),
  getMatches: vi.fn(async () => []),
  getMatchdays: vi.fn(async () => ({ clubs: [], fixtures: [] })),
  forgetLeague: vi.fn(),
  withRecentForm: (standings: unknown) => standings,
}))

vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(async () => ({ matches: [], fetchedAt: Date.now(), servedStale: false })), getLatestScores: vi.fn() }))

const football = await import('@/services/footballData')
const getLeagueSummary = vi.mocked(football.getLeagueSummary)

const summary = makeLeagueSummary()

const renderDashboard = (url = '/premier-league') => renderRoute(<LeagueDashboard />, { path: '/:leagueId', url })

afterEach(() => {
  vi.clearAllMocks()
})

const finished = (id: string, home: number, away: number, status: Match['status'] = 'FINISHED'): Match => ({
  id,
  leagueId: 'premier-league',
  season: '2026-27',
  matchday: 0,
  utcDate: new Date().toISOString(),
  status,
  homeTeam: makeTeam(home),
  awayTeam: makeTeam(away),
  homeScore: 1,
  awayScore: 0,
  events: [],
})

/** Two clubs, no matches played yet. */
function emptyTable() {
  const base = makeLeagueSummary('premier-league', 2)
  const zero = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 }
  return { ...base, standings: base.standings.map((row) => ({ ...row, ...zero })) }
}

describe('LeagueDashboard', () => {
  it('renders the standings surface once the summary resolves', async () => {
    getLeagueSummary.mockResolvedValue(summary)
    renderDashboard()

    expect(await screen.findByRole('heading', { name: /full standings table|komplette tabelle/i })).toBeInTheDocument()
    expect(screen.getAllByText(/premier league/i).length).toBeGreaterThan(0)
    expect(getLeagueSummary).toHaveBeenCalledWith(expect.objectContaining({ leagueId: 'premier-league' }))
  })

  it('shows a recoverable error card with a working retry when the load fails', async () => {
    getLeagueSummary.mockRejectedValueOnce(new Error('All live sources failed')).mockResolvedValueOnce(summary)
    renderDashboard()

    expect(await screen.findByText('All live sources failed')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /erneut versuchen|try again/i }))
    expect(await screen.findByRole('heading', { name: /full standings table|komplette tabelle/i })).toBeInTheDocument()
    expect(getLeagueSummary).toHaveBeenCalledTimes(2)
  })

  it('shows the running match in the table and lets you switch to the official one', async () => {
    getLeagueSummary.mockResolvedValue(emptyTable())
    vi.mocked(football.getMatches).mockResolvedValue([finished('m1', 1, 0, 'LIVE')])
    renderDashboard()

    const live = await screen.findByRole('button', { name: 'Live' })
    expect(live).toHaveAttribute('aria-pressed', 'true')
    const clubs = () => within(screen.getByRole('list', { name: /komplette tabelle/i })).getAllByText(/^Test Club/).map((node) => node.textContent)
    expect(clubs()).toEqual(['Test Club 2', 'Test Club 1'])
    expect(screen.getByText('Plätze gewonnen: 1')).toBeInTheDocument()
    expect(football.forgetLeague).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Offiziell' }))
    expect(clubs()).toEqual(['Test Club 1', 'Test Club 2'])
  })

  it('reloads the table past the caches when a result is missing in it', async () => {
    getLeagueSummary.mockResolvedValue(emptyTable())
    vi.mocked(football.getMatches).mockResolvedValue([finished('m1', 1, 0)])
    renderDashboard()

    await waitFor(() => expect(football.forgetLeague).toHaveBeenCalledWith('premier-league', { tableOnly: true }))
    await waitFor(() => expect(getLeagueSummary).toHaveBeenCalledTimes(2))
  })

  it('shows a not-found state for an unknown league without fetching', () => {
    renderDashboard('/not-a-league')

    expect(screen.getByText(/seite nicht gefunden|page not found/i)).toBeInTheDocument()
    expect(getLeagueSummary).not.toHaveBeenCalled()
  })
})
