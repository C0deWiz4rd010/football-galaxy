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
    renderDashboard('/premier-league?tab=matches')

    const match = await screen.findByRole('button', { name: 'Test Club 1 – Test Club 2 folgen' })
    expect(match.parentElement!.closest('a, button')).toBeNull()
    await userEvent.click(match)
    expect(match).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('tab', { name: 'Übersicht' }))
    // The same player also leads the assists, so both stars change together.
    const players = screen.getAllByRole('button', { name: 'Leader 1 folgen' })
    expect(players).toHaveLength(2)
    expect(players[0]!.parentElement!.closest('a, button')).toBeNull()
    await userEvent.click(players[0]!)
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
    // The click a lifted finger produces is swallowed; without it the next test's click would be.
    expect(fireEvent.click(document.body)).toBe(false)
  })

  describe('table tab', () => {
    const played = (id: string, home: number, away: number, day: string): Match => ({ ...finished(id, home, away), utcDate: `${day}T14:00:00Z` })
    const upcoming: Match = { ...played('9', 0, 1, '2027-05-20'), status: 'SCHEDULED', homeScore: undefined, awayScore: undefined }
    const open = (query: string) => {
      getLeagueSummary.mockResolvedValue(emptyTable())
      vi.mocked(football.getMatches).mockResolvedValue([played('1', 1, 0, '2026-08-15'), upcoming])
      return renderDashboard(`/premier-league?tab=table${query}`)
    }
    const names = () => within(screen.getByRole('list', { name: /komplette tabelle/i })).getAllByText(/^Test Club \d$/).map((node) => node.textContent)

    it('opens a row to show the matches of the club, with links to them', async () => {
      open('')
      const row = await screen.findByRole('button', { name: /^1.*Test Club 1/ })
      expect(row).toHaveAttribute('aria-expanded', 'false')
      await userEvent.click(row)
      expect(row).toHaveAttribute('aria-expanded', 'true')
      const panel = document.getElementById(row.getAttribute('aria-controls')!)!
      expect(within(panel).getByRole('link', { name: /1:0/ })).toHaveAttribute('href', '/premier-league/match/1')
      expect(within(panel).getByRole('link', { name: 'Zur Klubseite' })).toHaveAttribute('href', '/premier-league/team/100')
    })

    it('splits the table and offers no halves without matchday numbers', async () => {
      open('&scope=home')
      expect(await screen.findByRole('button', { name: 'Heim' })).toHaveAttribute('aria-pressed', 'true')
      expect(names()).toEqual(['Test Club 2', 'Test Club 1'])
      expect(screen.queryByRole('button', { name: 'Hinrunde' })).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Gesamt' }))
      await waitFor(() => expect(names()).toEqual(['Test Club 1', 'Test Club 2']))
    })

    it('moves through the season with the slider', async () => {
      vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
      getLeagueSummary.mockResolvedValue(emptyTable())
      vi.mocked(football.getMatches).mockResolvedValue([played('1', 1, 0, '2026-08-15'), played('2', 0, 1, '2026-08-22')])
      renderDashboard('/premier-league?tab=table&mode=journey')
      const slider = await screen.findByRole('slider', { name: 'Runde wählen' }, { timeout: 10_000 })
      expect(slider).toHaveValue('1')
      const firstRow = () => screen.getAllByRole('row')[1]!
      expect(within(firstRow()).getAllByRole('cell').at(-1)).toHaveTextContent('3')
      fireEvent.change(slider, { target: { value: '0' } })
      expect(firstRow()).toHaveTextContent('Test Club 2')
      expect(within(screen.getAllByRole('row')[2]!).getAllByRole('cell').at(-1)).toHaveTextContent('0')
    })

    it('recalculates the table with a prediction, stores and resets it', async () => {
      const view = open('&mode=calculator')
      expect(await screen.findByText(/Noch nichts getippt/)).toBeInTheDocument()
      const tips = screen.getByRole('group', { name: 'Test Club 1 – Test Club 2' })
      await userEvent.click(within(tips).getByRole('button', { name: 'Sieg Test Club 1' }))
      expect(screen.getByText(/1 getipptes Spiel/)).toBeInTheDocument()
      fireEvent.change(within(tips).getByRole('textbox', { name: 'Tore Test Club 1' }), { target: { value: '4' } })
      expect(screen.getAllByRole('row')[1]).toHaveTextContent('Test Club 1')
      view.unmount()

      open('&mode=calculator')
      expect(await screen.findByRole('textbox', { name: 'Tore Test Club 1' })).toHaveValue('4')
      await userEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
      expect(screen.getByText(/Noch nichts getippt/)).toBeInTheDocument()
      expect(Object.keys(localStorage).filter((key) => key.startsWith('football-simulation'))).toEqual([])
    })

    it('keeps the tip while one goal field is emptied for a new number', async () => {
      open('&mode=calculator')
      const home = await screen.findByRole('textbox', { name: 'Tore Test Club 1' })
      const away = screen.getByRole('textbox', { name: 'Tore Test Club 2' })
      fireEvent.change(home, { target: { value: '3' } })
      fireEvent.change(away, { target: { value: '2' } })
      fireEvent.change(home, { target: { value: '' } })
      expect(home).toHaveValue('')
      expect(away).toHaveValue('2')
      fireEvent.change(home, { target: { value: '1' } })
      expect([home, away].map((input) => (input as HTMLInputElement).value)).toEqual(['1', '2'])
      await userEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
    })

    it('shows a shared simulation without touching the own one', async () => {
      const key = 'football-simulation-v1:premier-league:'
      open('&mode=calculator&sim=9.3.0')
      expect(await screen.findByText(/Geteilte Simulation/)).toBeInTheDocument()
      const input = screen.getByRole('textbox', { name: 'Tore Test Club 1' })
      expect(input).toHaveValue('3')
      expect(input).toBeDisabled()
      expect(Object.keys(localStorage).some((name) => name.startsWith(key))).toBe(false)
      await userEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))
      await waitFor(() => expect(screen.queryByText(/Geteilte Simulation/)).not.toBeInTheDocument())
      expect(screen.getByRole('textbox', { name: 'Tore Test Club 1' })).toHaveValue('3')
      expect(Object.keys(localStorage).some((name) => name.startsWith(key))).toBe(true)
    })
  })

  it('shows a not-found state for an unknown league without fetching', () => {
    renderDashboard('/not-a-league')

    expect(screen.getByText(/seite nicht gefunden|page not found/i)).toBeInTheDocument()
    expect(getLeagueSummary).not.toHaveBeenCalled()
  })
})
