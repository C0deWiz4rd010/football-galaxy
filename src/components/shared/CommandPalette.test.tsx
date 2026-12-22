import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { addRecentPick, readRecentPicks } from '@/lib/recentSearches'
import { renderRoute } from '@/test/renderWithProviders'

import CommandPalette from './CommandPalette'

vi.mock('@/services/espn/search', () => ({
  searchFootball: vi.fn(async () => ({ teams: [{ kind: 'team', id: '7', name: 'FC Suchtreffer', leagueId: 'bundesliga' }], players: [] })),
}))

const club = { id: '1', leagueId: 'bundesliga' as const, name: 'Lieblingsklub' }

function Where() {
  return <output data-testid="path">{useLocation().pathname}</output>
}

const renderPalette = () =>
  renderRoute(
    <>
      <CommandPalette open onOpenChange={() => undefined} />
      <Where />
    </>,
    { path: '*', url: '/' },
  )

const groups = () => screen.getAllByRole('group').map((group) => group.getAttribute('aria-labelledby') && document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent)

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
})

describe('CommandPalette', () => {
  it('starts with recent picks and favorites, without duplicate values', () => {
    localStorage.setItem('football-favorites-v2', JSON.stringify({ teams: [club], players: [], matches: [] }))
    addRecentPick([], { kind: 'team', ...club })
    renderPalette()

    expect(groups().slice(0, 3)).toEqual(['Zuletzt gesucht', 'Favoriten', 'Schnellnavigation'])
    const values = screen.getAllByRole('option').map((option) => option.getAttribute('data-value'))
    expect(new Set(values).size).toBe(values.length)
  })

  it('remembers what was opened from the results', async () => {
    renderPalette()
    expect(screen.queryByText('Zuletzt gesucht')).not.toBeInTheDocument()

    await userEvent.type(screen.getByRole('combobox'), 'such')
    await userEvent.click(await screen.findByRole('option', { name: /FC Suchtreffer/ }))

    expect(screen.getByTestId('path')).toHaveTextContent('/bundesliga/team/7')
    expect(readRecentPicks()).toEqual([{ kind: 'team', id: '7', leagueId: 'bundesliga', name: 'FC Suchtreffer' }])
    const recent = screen.getByRole('group', { name: 'Zuletzt gesucht' })
    expect(within(recent).getByText('FC Suchtreffer')).toBeInTheDocument()
  })

  it('clears the recent picks', async () => {
    addRecentPick([], { kind: 'league', id: 'serie-a', leagueId: 'serie-a', name: 'Serie A' })
    renderPalette()
    await userEvent.click(screen.getByRole('option', { name: 'Zuletzt gesucht leeren' }))
    expect(screen.queryByText('Zuletzt gesucht')).not.toBeInTheDocument()
    expect(readRecentPicks()).toEqual([])
  })
})
