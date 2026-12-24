import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NotFoundError } from '@/services/errors'
import { makeTeam } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import TeamDetail from './TeamDetail'

vi.mock('@/services/footballData', () => ({
  getTeam: vi.fn(),
  getSquad: vi.fn(async () => ({ teamId: '1', players: [] })),
  getLeagueSummary: vi.fn(async () => ({ standings: [] })),
  getMatchdays: vi.fn(async () => ({ clubs: [], fixtures: [] })),
  forgetLeague: vi.fn(),
  getMatches: vi.fn(async () => []),
  formFromMatches: () => [],
  withRecentForm: (standings: unknown) => standings,
}))

vi.mock('@/services/espn/previousSeason', () => ({ getPreviousSeason: vi.fn(async () => null) }))
vi.mock('@/services/espn/cups', () => ({ getCupTable: vi.fn(async () => ({ standings: [], fetchedAt: Date.now(), servedStale: false })), getClubCupMatches: vi.fn(async () => []), getCupMatches: vi.fn(async () => []), getLeagueClubIds: vi.fn(async () => []) }))
vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(async () => ({ matches: [], fetchedAt: Date.now(), servedStale: false })), getLatestScores: vi.fn() }))

const football = await import('@/services/footballData')
const getTeam = vi.mocked(football.getTeam)

const renderTeam = (search = '') => renderRoute(<TeamDetail />, { path: '/:leagueId/team/:teamId', url: `/premier-league/team/999${search}` })

afterEach(() => vi.clearAllMocks())

describe('TeamDetail states', () => {
  it('shows "not found" for an unknown club instead of loading forever', async () => {
    getTeam.mockRejectedValue(new NotFoundError('Unknown team 999'))
    renderTeam()

    expect(await screen.findByText(/nicht gefunden|not found/i)).toBeInTheDocument()
    expect(getTeam).toHaveBeenCalledTimes(1)
  })

  it('shows a retryable error when the sources fail', async () => {
    getTeam.mockRejectedValue(new Error('All live sources failed'))
    renderTeam()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /erneut versuchen|try again/i })).toBeInTheDocument()
  })

  it('says that the schedule failed instead of "no next match"', async () => {
    getTeam.mockResolvedValue(makeTeam(0) as Awaited<ReturnType<typeof football.getTeam>>)
    vi.mocked(football.getMatches).mockRejectedValueOnce(new Error('down'))
    renderTeam()

    expect((await screen.findAllByText('Die Spiele konnten nicht geladen werden')).length).toBe(2)
    expect(screen.queryByText('Noch kein Trend')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Statistik' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('opens the tab named in the URL and follows the club with a star', async () => {
    getTeam.mockResolvedValue(makeTeam(0) as Awaited<ReturnType<typeof football.getTeam>>)
    renderTeam('?tab=form')

    expect(await screen.findByRole('tab', { selected: true })).toHaveTextContent('Form')
    await userEvent.click(screen.getByRole('tab', { name: 'Kader' }))
    expect(await screen.findByRole('tab', { name: 'Kader', selected: true })).toBeInTheDocument()

    const follow = screen.getByRole('button', { name: 'Folgen' })
    await userEvent.click(follow)
    expect(follow).toHaveAttribute('aria-pressed', 'true')
  })
})
