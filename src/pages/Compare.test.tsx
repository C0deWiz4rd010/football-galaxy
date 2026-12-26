import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { makeLeagueSummary, makePlayer } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import Compare from './Compare'

vi.mock('@/services/footballData', () => ({
  getPlayer: vi.fn(async ({ playerId }: { playerId: string }) =>
    makePlayer({ id: playerId, name: `Player ${playerId}`, stats: { goals: playerId === 'espn-1' ? 29 : 24, assists: 3 } }),
  ),
  getLeagueSummary: vi.fn(async () => makeLeagueSummary()),
  getMatches: vi.fn(async () => []),
  formFromMatches: () => [],
}))
vi.mock('@/services/espn/playerLog', () => ({ getPlayerLog: vi.fn(async () => ({ matches: [], fetchedAt: 0, servedStale: false })) }))
vi.mock('@/services/espn/search', () => ({
  searchFootball: vi.fn(async () => ({
    teams: [],
    players: [1, 3].map((id) => ({ kind: 'player', id: `espn-${id}`, name: `Player espn-${id}`, leagueId: 'premier-league' })),
  })),
}))

const renderCompare = (search: string) => renderRoute(<Compare />, { path: '/compare', url: `/compare${search}` })
afterEach(() => vi.clearAllMocks())

describe('Compare', () => {
  it('opens a shared pair, marks the better value and drops one player', async () => {
    renderCompare('?p1=espn-1&l1=premier-league&p2=espn-2&l2=premier-league')

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Player espn-1')).toBeInTheDocument()
    expect(await within(table).findByText('Player espn-2')).toBeInTheDocument()
    expect(within(table).getByText('29')).toHaveTextContent('Bestwert')
    expect(within(table).getByText('24')).not.toHaveTextContent('Bestwert')

    await userEvent.click(screen.getByRole('button', { name: 'Player espn-1 entfernen' }))
    await waitFor(() => expect(within(table).queryByText('Player espn-1')).not.toBeInTheDocument())
    expect(within(table).getByText('Player espn-2')).toBeInTheDocument()
  })

  it('adds a player through the search, without offering one twice', async () => {
    renderCompare('?p1=espn-1&l1=premier-league')
    await userEvent.type(await screen.findByRole('combobox'), 'play')

    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(1)
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(await within(screen.getByRole('table')).findByText('Player espn-3')).toBeInTheDocument()
  })

  it('stops at four', async () => {
    renderCompare(`?${[1, 2, 3, 4].map((n) => `p${n}=espn-${n}&l${n}=premier-league`).join('&')}`)
    expect(await screen.findByText('Player espn-4')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('compares clubs of one league by place, but not across leagues', async () => {
    renderCompare('?mode=teams&t1=100&tl1=premier-league&t2=101&tl2=premier-league')
    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Test Club 1')).toBeInTheDocument()
    expect(within(table).getByText('1', { selector: 'span' })).toHaveTextContent('Bestwert')
  })
})
