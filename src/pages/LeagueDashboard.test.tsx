import { useState } from 'react'

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LeagueTable } from '@/components/league/LeagueTable'
import type { LiveTable } from '@/lib/liveTable'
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
  localStorage.clear()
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
    await waitFor(() => expect(clubs()).toEqual(['Test Club 1', 'Test Club 2']))
  })

  it('reloads the table past the caches when a result is missing in it', async () => {
    getLeagueSummary.mockResolvedValue(emptyTable())
    vi.mocked(football.getMatches).mockResolvedValue([finished('m1', 1, 0)])
    renderDashboard()

    await waitFor(() => expect(football.forgetLeague).toHaveBeenCalledWith('premier-league', { tableOnly: true }))
    await waitFor(() => expect(getLeagueSummary).toHaveBeenCalledTimes(2))
  })

  it('opens the table view named in the URL', async () => {
    getLeagueSummary.mockResolvedValue(emptyTable())
    vi.mocked(football.getMatches).mockResolvedValue([finished('m1', 1, 0, 'LIVE')])
    renderDashboard('/premier-league?table=official')
    expect(await screen.findByRole('button', { name: 'Offiziell' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens the round named in the URL, also by the id it had before matchday numbers arrived', async () => {
    getLeagueSummary.mockResolvedValue(summary)
    const round = (matchday: number, day: string): Match => ({ ...finished(`m${matchday}`, 0, 1), matchday, utcDate: `${day}T15:00:00Z` })
    vi.mocked(football.getMatches).mockResolvedValue([round(1, '2026-08-15'), round(2, '2026-08-22'), round(3, '2026-08-29')])
    renderDashboard('/premier-league?round=2026-08-22T15%3A00%3A00Z')

    expect(await screen.findByText('Spieltag 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Runde' }))
    expect(await screen.findByText('Spieltag 1')).toBeInTheDocument()
  })

  it('follows a club from the table without a button inside a link', async () => {
    getLeagueSummary.mockResolvedValue(summary)
    renderDashboard()
    const star = await screen.findByRole('button', { name: 'Test Club 1 folgen' })
    expect(star.closest('a')).toBeNull()
    await userEvent.click(star)
    expect(star).toHaveAttribute('aria-pressed', 'true')
  })

  it('follows a match from the matchday list and a player from the scorer list', async () => {
    getLeagueSummary.mockResolvedValue(summary)
    const next: Match = { ...finished('m1', 0, 1, 'SCHEDULED'), homeScore: undefined, awayScore: undefined }
    vi.mocked(football.getMatches).mockResolvedValue([next])
    renderDashboard()

    const match = await screen.findByRole('button', { name: 'Test Club 1 – Test Club 2 folgen' })
    // The same player also leads the assists, so both stars change together.
    const players = screen.getAllByRole('button', { name: 'Leader 1 folgen' })
    expect(players).toHaveLength(2)
    for (const star of [match, players[0]!]) {
      expect(star.parentElement!.closest('a, button')).toBeNull()
      await userEvent.click(star)
    }
    expect(match).toHaveAttribute('aria-pressed', 'true')
    players.forEach((star) => expect(star).toHaveAttribute('aria-pressed', 'true'))

    const stored = JSON.parse(localStorage.getItem('football-favorites-v2')!)
    expect(stored.matches).toEqual([{ id: 'm1', leagueId: 'premier-league', name: 'Test Club 1 – Test Club 2', utcDate: next.utcDate }])
    expect(stored.players).toEqual([{ id: 'espn-1000', leagueId: 'premier-league', name: 'Leader 1', image: '' }])
  })

  it('keeps the star next to the club in the desktop table', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    getLeagueSummary.mockResolvedValue(summary)
    renderDashboard()
    const headers = (await screen.findAllByRole('columnheader')).map((node) => node.textContent)
    expect(headers.indexOf('Favoriten')).toBe(headers.indexOf('Team') + 1)
    vi.unstubAllGlobals()
  })

  it('keeps the focus in the desktop table when the live table is rebuilt', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    const rebuild = { current: () => {} }
    function Harness() {
      const [live, setLive] = useState<LiveTable>({ standings: summary.standings, playing: new Set(), movement: new Map() })
      rebuild.current = () => setLive((current) => ({ ...current }))
      return <LeagueTable standings={live.standings} live={live} />
    }
    renderRoute(<Harness />, { path: '/', url: '/' })
    const star = screen.getByRole('button', { name: 'Test Club 3 folgen' })
    star.focus()
    act(() => rebuild.current())
    expect(star).toHaveFocus()
    vi.unstubAllGlobals()
  })

  it('sorts the desktop table by a valid URL value only', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    getLeagueSummary.mockResolvedValue(summary)
    const sorted = renderDashboard('/premier-league?sort=points.asc')
    expect(await screen.findByRole('columnheader', { name: 'Pkt' })).toHaveAttribute('aria-sort', 'ascending')
    sorted.unmount()
    renderDashboard('/premier-league?sort=team.name')
    expect(await screen.findByRole('columnheader', { name: 'Pkt' })).toHaveAttribute('aria-sort', 'none')
    vi.unstubAllGlobals()
  })

  it('switches the league by link and by swipe, without wrap-around', async () => {
    getLeagueSummary.mockResolvedValue(summary)
    renderDashboard()
    const heading = await screen.findByRole('heading', { name: /komplette tabelle/i })
    const current = () => within(screen.getByRole('navigation', { name: 'Liga wechseln' })).getByRole('link', { current: 'page' })
    const swipe = (target: Element, from: [number, number], to: [number, number]) => {
      const at = ([clientX, clientY]: [number, number]) => ({ clientX, clientY })
      fireEvent.touchStart(target, { touches: [at(from)] })
      fireEvent.touchMove(target, { touches: [at(to)] })
      fireEvent.touchEnd(target, { touches: [], changedTouches: [at(to)] })
    }
    expect(current()).toHaveTextContent('Premier League')

    swipe(heading, [100, 200], [300, 200]) // right on the first league
    swipe(heading, [300, 200], [220, 500]) // scrolling
    swipe(heading, [10, 200], [300, 200]) // from the edge
    fireEvent.touchStart(heading, { touches: [{ clientX: 300, clientY: 200 }, { clientX: 350, clientY: 200 }] })
    fireEvent.touchEnd(heading, { touches: [], changedTouches: [{ clientX: 100, clientY: 200 }] })
    await Promise.resolve()
    expect(current()).toHaveTextContent('Premier League')

    swipe(heading, [300, 200], [150, 210])
    await waitFor(() => expect(current()).toHaveTextContent('La Liga'))
  })

  it('shows a not-found state for an unknown league without fetching', () => {
    renderDashboard('/not-a-league')

    expect(screen.getByText(/seite nicht gefunden|page not found/i)).toBeInTheDocument()
    expect(getLeagueSummary).not.toHaveBeenCalled()
  })
})
