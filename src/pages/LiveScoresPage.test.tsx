import { screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import type { LeagueId, Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'
import { renderRoute } from '@/test/renderWithProviders'

import LiveScoresPage from './LiveScoresPage'

vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(), getLatestScores: vi.fn() }))
const { getDayScores, getLatestScores } = await import('@/services/espn/scores')

const scores = (matches: Match[] = []) => ({ matches, fetchedAt: Date.now(), servedStale: false })
const match = (leagueId: LeagueId, status: Match['status']): Match => ({
  id: leagueId, leagueId, season: '2026-27', matchday: 0, utcDate: new Date().toISOString(), status,
  homeTeam: makeTeam(0, leagueId), awayTeam: makeTeam(1, leagueId), homeScore: 2, awayScore: 1, minute: 'HT', events: [],
})

afterEach(() => vi.clearAllMocks())

it('names the league that failed and keeps showing the others', async () => {
  vi.mocked(getDayScores).mockImplementation(async (leagueId) => {
    if (leagueId === 'bundesliga') throw new Error('down')
    return scores(leagueId === 'serie-a' ? [match('serie-a', 'LIVE')] : [])
  })
  renderRoute(<LiveScoresPage />, { path: '/live', url: '/live' })

  expect(await screen.findByText('HZ')).toBeInTheDocument()
  expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('Gerade nicht erreichbar: Bundesliga')
  expect(getLatestScores).not.toHaveBeenCalled()
})

it('shows the latest results, labelled as such, on a day without matches', async () => {
  vi.mocked(getDayScores).mockResolvedValue(scores())
  vi.mocked(getLatestScores).mockImplementation(async (leagueId) => scores([match(leagueId, 'FINISHED')]))
  renderRoute(<LiveScoresPage />, { path: '/live', url: '/live' })

  expect(await screen.findByRole('heading', { name: 'Zuletzt gespielt' })).toBeInTheDocument()
  expect(screen.getByText('Heute keine Spiele')).toBeInTheDocument()
})
