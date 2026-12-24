import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Loaded up front: the pages import it lazily, which can take longer than a query waits.
import '@/components/favorites/ClubPickerDialog'
import WelcomeClubPicker from '@/components/favorites/WelcomeClubPicker'
import type { Match } from '@/services/types'
import { makeLeagueSummary, makeTeam } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import FavoritesPage from './FavoritesPage'

vi.mock('@/services/footballData', () => ({
  getLeagueSummary: vi.fn(),
  getMatches: vi.fn(),
  getMatchdays: vi.fn(async () => ({ clubs: [], fixtures: [] })),
  forgetLeague: vi.fn(),
  withRecentForm: (standings: unknown) => standings,
}))
vi.mock('@/services/espn/cups', () => ({ getCupTable: vi.fn(async () => ({ standings: [], fetchedAt: Date.now(), servedStale: false })), getClubCupMatches: vi.fn(async () => []), getCupMatches: vi.fn(async () => []), getLeagueClubIds: vi.fn(async () => []) }))
vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(async () => ({ matches: [], fetchedAt: Date.now(), servedStale: false })), getLatestScores: vi.fn() }))

const football = await import('@/services/footballData')
const getLeagueSummary = vi.mocked(football.getLeagueSummary)
const getMatches = vi.mocked(football.getMatches)

const DAY = 24 * 3_600_000
const at = (offset: number) => new Date(Date.now() + offset).toISOString()

const match = (id: string, home: number, away: number, offset: number, rest: Partial<Match> = {}): Match => ({
  id,
  leagueId: 'premier-league',
  season: '2026-27',
  matchday: 0,
  utcDate: at(offset),
  status: 'SCHEDULED',
  homeTeam: makeTeam(home),
  awayTeam: makeTeam(away),
  events: [],
  ...rest,
})
const club = (index: number) => ({ id: makeTeam(index).id, leagueId: 'premier-league', name: makeTeam(index).name })
const store = (data: object) => localStorage.setItem('football-favorites-v2', JSON.stringify({ teams: [], players: [], matches: [], ...data }))
const renderPage = () => renderRoute(<FavoritesPage />, { path: '/favorites', url: '/favorites' })
const card = async (name: string) => (await screen.findByRole('heading', { level: 3, name: new RegExp(name) })).closest('li')!
const clubOrder = () => screen.getAllByRole('heading', { level: 3 }).map((node) => /Test Club \d+/.exec(node.textContent!)![0])

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  getLeagueSummary.mockImplementation(async (params) => makeLeagueSummary(params?.leagueId, 4))
  getMatches.mockResolvedValue([])
})

describe('FavoritesPage', () => {
  it('shows place, next match and last result, and never a called-off match as next', async () => {
    store({ teams: [club(0)] })
    getMatches.mockResolvedValue([
      match('off', 0, 1, DAY, { status: 'POSTPONED' }),
      match('next', 2, 0, 2 * DAY),
      match('last', 0, 3, -5 * DAY, { status: 'FINISHED', homeScore: 3, awayScore: 1 }),
    ])
    renderPage()

    const row = within(await card('Test Club 1'))
    expect(await row.findByText('#1 · 18 Pkt')).toBeInTheDocument()
    expect((await row.findByText('Nächstes Spiel')).parentElement).toHaveTextContent(/TC3 – TC1/)
    expect(row.getByText('Letztes Ergebnis').parentElement).toHaveTextContent(/TC1 3:1 TC4/)
    expect(row.queryByText(/TC2/)).not.toBeInTheDocument()
    expect(row.getByRole('link', { name: /Test Club 1/ })).toHaveAttribute('href', '/premier-league/team/100')
  })

  it('shows a running match with score and minute', async () => {
    store({ teams: [club(0)] })
    getMatches.mockResolvedValue([match('live', 0, 1, -DAY / 24, { status: 'LIVE', homeScore: 1, awayScore: 0, minute: "67'" })])
    renderPage()

    const fact = (await screen.findByText('Läuft gerade')).parentElement
    expect(fact).toHaveTextContent(/TC1 1:0 TC2/)
    expect(fact).toHaveTextContent("67'")
  })

  it('has no accessibility violations', async () => {
    store({ teams: [club(0), club(1)], players: [{ id: 'espn-9', leagueId: 'la-liga', name: 'Test Player' }], matches: [{ id: 'm1', leagueId: 'premier-league', name: 'TC1 – TC2', utcDate: at(DAY) }] })
    getMatches.mockResolvedValue([match('m1', 0, 1, DAY)])
    const { container } = renderPage()
    await screen.findAllByText('Letztes Ergebnis')
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
    expect(result.violations.map((violation) => violation.id)).toEqual([])
  })

  it('offers a retry when a league fails', async () => {
    store({ teams: [club(0)] })
    getLeagueSummary.mockRejectedValueOnce(new Error('down'))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }))
    expect(await screen.findByText('#1 · 18 Pkt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).not.toBeInTheDocument()
  })

  it('reorders by keyboard and keeps the focus on the moved club', async () => {
    store({ teams: [club(0), club(1), club(2)] })
    renderPage()
    await card('Test Club 1')
    expect(screen.getByRole('button', { name: 'Test Club 1 nach oben' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Test Club 3 nach unten' })).toBeDisabled()

    screen.getByRole('button', { name: 'Test Club 1 nach unten' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(clubOrder()).toEqual(['Test Club 2', 'Test Club 1', 'Test Club 3'])
    expect(screen.getByRole('button', { name: 'Test Club 1 nach unten' })).toHaveFocus()
    expect(screen.getByText('Test Club 1: jetzt Platz 2 von 3')).toBeInTheDocument()

    await userEvent.keyboard('{Enter}')
    expect(clubOrder()).toEqual(['Test Club 2', 'Test Club 3', 'Test Club 1'])
    expect(screen.getByRole('button', { name: 'Test Club 1 nach oben' })).toHaveFocus()
  })

  it('announces only the entry that was moved', async () => {
    store({ teams: [club(0), club(1), club(2)] })
    renderPage()
    await card('Test Club 1')
    const announced = () => screen.getAllByRole('status').map((node) => node.textContent).filter((text) => text?.includes('jetzt Platz'))

    await userEvent.click(screen.getByRole('button', { name: 'Test Club 1 nach unten' }))
    await userEvent.click(screen.getByRole('button', { name: 'Test Club 1 nach unten' }))
    await userEvent.click(screen.getByRole('button', { name: 'Test Club 2 nach unten' }))
    expect(announced()).toEqual(['Test Club 2: jetzt Platz 2 von 3'])
    await userEvent.click(screen.getByRole('button', { name: 'Test Club 3 folgen' }))
    expect(announced()).toEqual(['Test Club 2: jetzt Platz 2 von 3'])
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('updates followed matches from the season list and drops long finished ones', async () => {
    const entry = (id: string) => ({ id, leagueId: 'premier-league', name: `Spiel ${id}`, utcDate: at(-10 * DAY) })
    store({ matches: [entry('moved'), entry('played')] })
    const moved = match('moved', 0, 1, 20 * DAY)
    getMatches.mockResolvedValue([moved, match('played', 2, 3, -10 * DAY, { status: 'FINISHED', homeScore: 1, awayScore: 0 })])
    renderPage()

    expect(screen.getByRole('link', { name: /Spiel moved/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: /Spiel played/ })).not.toBeInTheDocument())
    expect(JSON.parse(localStorage.getItem('football-favorites-v2')!).matches).toEqual([{ ...entry('moved'), utcDate: moved.utcDate }])
    // Nobody unfollowed anything, so the focus stays where it was.
    expect(document.body).toHaveFocus()
  })

  it('lists followed players and matches; a moved match links to its new day', async () => {
    const day = (iso: string) => new Date(iso).toLocaleDateString('sv-SE')
    store({
      players: [{ id: 'espn-9', leagueId: 'la-liga', name: 'Test Player' }],
      matches: [{ id: 'm1', leagueId: 'premier-league', name: 'TC1 – TC2', utcDate: at(DAY) }],
    })
    const moved = match('m1', 0, 1, 3 * DAY)
    getMatches.mockResolvedValue([moved])
    renderPage()

    expect(screen.getByRole('link', { name: /Test Player.*La Liga/ })).toHaveAttribute('href', '/la-liga/player/espn-9')
    await waitFor(() => expect(screen.getByRole('link', { name: /TC1 – TC2/ })).toHaveAttribute('href', `/?date=${day(moved.utcDate)}`))
  })

  it('reloads a table that lags behind once per league, not once per card', async () => {
    store({ teams: [club(0), club(1), club(2)] })
    getMatches.mockResolvedValue([match('f1', 0, 1, -DAY / 8, { status: 'FINISHED', homeScore: 1, awayScore: 0 }), match('f2', 2, 3, -DAY / 8, { status: 'FINISHED', homeScore: 1, awayScore: 0 })])
    const { unmount, queryClient } = renderPage()

    await waitFor(() => expect(getLeagueSummary).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(football.forgetLeague).toHaveBeenCalledTimes(1)

    // Coming back within the interval does not ask again either.
    unmount()
    renderRoute(<FavoritesPage />, { path: '/favorites', url: '/favorites', queryClient })
    await card('Test Club 1')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(football.forgetLeague).toHaveBeenCalledTimes(1)
  })

  it('picks clubs from the empty state, loading only the chosen league', async () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Noch keine Favoriten' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Klubs wählen' }))

    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('button', { name: 'Test Club 1' })
    await userEvent.click(dialog.getByRole('button', { name: 'Bundesliga' }))
    await userEvent.click(await dialog.findByRole('button', { name: 'Test Club 2' }))
    expect(dialog.getByRole('button', { name: 'Test Club 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(new Set(getLeagueSummary.mock.calls.map(([params]) => params?.leagueId))).toEqual(new Set(['premier-league', 'bundesliga']))
    await userEvent.click(dialog.getByRole('button', { name: 'Fertig' }))

    expect(await card('Test Club 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Klubs hinzufügen' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('football-favorites-v2')!).teams).toEqual([{ id: '101', leagueId: 'bundesliga', name: 'Test Club 2', image: '' }])
  })
})

describe('WelcomeClubPicker', () => {
  const renderWelcome = () => renderRoute(<WelcomeClubPicker />, { path: '/', url: '/' })

  it('stays until the dialog closes, so several clubs can be chosen', async () => {
    renderWelcome()
    await userEvent.click(screen.getByRole('button', { name: 'Klubs wählen' }))
    const dialog = within(await screen.findByRole('dialog'))
    await userEvent.click(await dialog.findByRole('button', { name: 'Test Club 1' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Test Club 2' }))
    expect(dialog.getByText('Ausgewählt: 2')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Fertig' }))
    await waitFor(() => expect(screen.queryByText('Wem drückst du die Daumen?')).not.toBeInTheDocument())
  })

  it('remembers that it was skipped', async () => {
    const first = renderWelcome()
    await userEvent.click(screen.getByRole('button', { name: 'Überspringen' }))
    expect(screen.queryByText('Wem drückst du die Daumen?')).not.toBeInTheDocument()
    first.unmount()
    renderWelcome()
    expect(screen.queryByText('Wem drückst du die Daumen?')).not.toBeInTheDocument()
  })
})
