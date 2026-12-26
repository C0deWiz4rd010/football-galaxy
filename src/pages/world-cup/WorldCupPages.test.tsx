import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/net/liveClient', async (original) => ({ ...(await original<typeof import('@/services/net/liveClient')>()), fetchLiveJson: vi.fn() }))

import { fetchLiveJson } from '@/services/net/liveClient'
import payload from '@/test/payloads/espn/world-cup.json'
import { renderRoute } from '@/test/renderWithProviders'

import { WorldCupMatchDetailPage } from './WorldCupPages'

afterEach(() => vi.clearAllMocks())

describe('World Cup match page', () => {
  it('shows a shoot-out as a draw plus the penalties, with course, line-ups and statistics', async () => {
    vi.mocked(fetchLiveJson).mockImplementation(async (url: string) => (url.includes('/summary') ? payload.summary : { events: url.includes('202606') ? payload.events : [] }) as never)

    renderRoute(<WorldCupMatchDetailPage />, { path: '/world-cup-2026/match/:matchId', url: `/world-cup-2026/match/${payload.summary.header.id}` })

    expect(await screen.findByText('Paraguay gewinnt 4:3 im Elfmeterschießen')).toBeInTheDocument()
    expect(screen.queryByText('4:5')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Verlauf' })).toBeInTheDocument()
    expect(screen.getByRole('table')).toHaveTextContent('Ballbesitz')
    expect(screen.getByRole('region', { name: 'Deutschland' })).toHaveTextContent('Neuer')
    // National teams have no player pages here.
    expect(screen.queryByRole('link', { name: /Neuer/ })).not.toBeInTheDocument()
  })
})
