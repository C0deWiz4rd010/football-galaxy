import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PlayerMatch } from '@/services/types'
import { makeLeagueSummary, makePlayer, makeTeam } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import PlayerDetail from './PlayerDetail'

vi.mock('@/services/footballData', () => ({
  getPlayer: vi.fn(async () => makePlayer()),
  getTeam: vi.fn(async () => makeTeam(0)),
  getLeagueSummary: vi.fn(async () => makeLeagueSummary()),
  getMatches: vi.fn(async () => []),
  getMatchdays: vi.fn(async () => ({ clubs: [], fixtures: [] })),
  forgetLeague: vi.fn(),
}))
vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(async () => ({ matches: [], fetchedAt: Date.now(), servedStale: false })), getLatestScores: vi.fn() }))
vi.mock('@/services/espn/playerLog', () => ({ getPlayerLog: vi.fn() }))
const getPlayerLog = vi.mocked((await import('@/services/espn/playerLog')).getPlayerLog)

const match = (day: number): PlayerMatch => ({
  matchId: `${4000 + day}`,
  utcDate: `2026-10-${10 + day}T15:00:00.000Z`,
  isHome: day % 2 === 0,
  opponent: makeTeam(day),
  goalsFor: 2,
  goalsAgainst: 0,
  goals: 1,
  assists: 0,
  yellowCards: 0,
  redCards: 0,
  shots: 2,
  shotsOnTarget: 1,
})
const renderPlayer = () => renderRoute(<PlayerDetail />, { path: '/:leagueId/player/:playerId', url: '/premier-league/player/espn-1' })
afterEach(() => vi.clearAllMocks())

describe('PlayerDetail', () => {
  it('shows form from five appearances, explains it on request and links every match', async () => {
    getPlayerLog.mockResolvedValue({ matches: [9, 8, 7, 6, 5, 4, 3, 2, 1].map(match), fetchedAt: Date.now(), servedStale: false })
    renderPlayer()

    const card = await screen.findByRole('region', { name: 'Aktuelle Form' })
    // Appearance 40, win 15, goal 25.
    expect(await within(card).findAllByText('80')).toHaveLength(6)
    expect(within(card).getAllByRole('link')).toHaveLength(5)

    const info = within(card).getByRole('button', { name: 'So wird die Form berechnet' })
    expect(within(card).getByText('Je Tor')).not.toBeVisible()
    await userEvent.click(info)
    expect(within(card).getByText('Je Tor')).toBeVisible()

    const log = screen.getByRole('region', { name: 'Spiel für Spiel' })
    expect(within(log).getAllByRole('link')).toHaveLength(8)
    await userEvent.click(within(log).getByRole('button', { name: /1 weitere/ }))
    expect(within(log).getAllByRole('link')).toHaveLength(9)
    // Away: the opponent stands first.
    expect(within(log).getByRole('link', { name: 'Test Club 10 gegen Test Club 1, 0:2: zum Spiel' })).toHaveAttribute('href', '/premier-league/match/4009')
  })

  it('keeps the page and offers a retry when the matches fail', async () => {
    getPlayerLog.mockRejectedValue(new Error('down'))
    renderPlayer()

    const log = await screen.findByRole('region', { name: 'Spiel für Spiel' })
    expect(await within(log).findByRole('button', { name: 'Erneut versuchen' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Test Player' })).toBeInTheDocument()
  })
})
