import axe from 'axe-core'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mapEvent } from '@/services/espn/mapMatch'
import { mapSummary } from '@/services/espn/match'
import { eventsResponseSchema } from '@/services/espn/schemas'
import { fetchLiveJson } from '@/services/net/liveClient'
import payload from '@/test/payloads/espn/cup.json'
import finalSummary from '@/test/payloads/espn/cup-final-summary.json'
import { renderRoute } from '@/test/renderWithProviders'

import CupPage from './CupPage'
import MatchDetail from './MatchDetail'

vi.mock('@/services/net/liveClient', async (original) => ({
  ...(await original<object>()),
  fetchLiveJson: vi.fn(),
  fetchedAtOf: () => Date.now(),
  wasServedStale: () => false,
}))
const mockedFetch = vi.mocked(fetchLiveJson)

const PSG = '160'
/** Answers like the feed: the table, one month with all knockout matches, a league with one club, the final. */
const answer = async (url: string) => {
  if (url.endsWith('fra.1/standings')) return { children: [{ standings: { entries: [{ team: { id: PSG }, stats: [] }] } }] }
  if (/(eng|esp|ger|ita)\.1\/standings$/.test(url)) return { children: [] }
  if (url.includes('/standings')) return payload.standings
  if (url.includes('/summary')) return finalSummary
  if (/dates=\d{6}&/.test(url)) return { events: url.includes('dates=202609') ? payload.knockout : [] }
  if (url.includes('dates=20260530')) return { events: payload.knockout.filter((event) => event.season.slug === 'final') }
  return { events: [] }
}
const open = (search = '') => renderRoute(<CupPage cupId="champions-league" />, { path: '/champions-league', url: `/champions-league${search}` })
const violations = async (container: HTMLElement) =>
  (await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((violation) => violation.id)

beforeEach(() => {
  localStorage.clear()
  mockedFetch.mockImplementation(answer as typeof fetchLiveJson)
})
afterEach(() => vi.clearAllMocks())

describe('CupPage', () => {
  it('shows the league phase with its zones', async () => {
    const { container } = open('?tab=table')
    const rows = await screen.findAllByRole('row')
    expect(rows).toHaveLength(5)
    expect(rows[1]).toHaveTextContent('Achtelfinale')
    expect(rows[4]).toHaveTextContent('Ausgeschieden')
    expect(await violations(container)).toEqual([])
  })

  it('shows the latest knockout round first and leads to each leg', async () => {
    const { container } = open('?tab=knockout')
    const final = await screen.findByRole('article', { name: /^Paris/ })
    expect(final).toHaveTextContent('(4)')
    fireEvent.click(screen.getByRole('button', { name: 'Halbfinale' }))
    const ties = screen.getAllByRole('article')
    expect(ties).toHaveLength(2)
    const psg = ties.find((tie) => tie.textContent?.includes('Paris'))!
    expect(within(psg).getByText('6')).toBeInTheDocument()
    expect(within(psg).getByRole('link', { name: /Rückspiel/ })).toHaveAttribute('href', '/champions-league/match/401862895')
    expect(await violations(container)).toEqual([])
  })

  it('steps through the rounds and shows totals and shoot-outs beside the score', async () => {
    open()
    expect(await screen.findByText('Finale')).toBeInTheDocument()
    expect(screen.getByText('i. E. 4:3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Runde' }))
    expect(await screen.findByText('Halbfinale')).toBeInTheDocument()
    expect(screen.getByText('gesamt 5:6')).toBeInTheDocument()
  })

  it('says that no ties are known yet', async () => {
    mockedFetch.mockImplementation((async (url: string) => (url.includes('/scoreboard') ? { events: [] } : answer(url))) as typeof fetchLiveJson)
    open('?tab=knockout')
    expect(await screen.findByText('Noch keine K.-o.-Paarungen')).toBeInTheDocument()
  })

  it('offers a retry when the matches fail, and still shows the table', async () => {
    mockedFetch.mockImplementation((async (url: string) => {
      if (url.includes('/scoreboard')) throw new Error('down')
      return answer(url)
    }) as typeof fetchLiveJson)
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('Europapokal-Daten')
    await userEvent.click(screen.getByRole('tab', { name: 'Ligaphase' }))
    expect(await screen.findAllByRole('row')).toHaveLength(5)
  })
})

describe('a cup match in the match centre', () => {
  it('names the round, shows the shoot-out and links only clubs with a page', async () => {
    renderRoute(<MatchDetail />, { path: '/:leagueId/match/:matchId', url: `/champions-league/match/${finalSummary.header.id}` })
    expect(await screen.findByText('i. E. 4:3')).toBeInTheDocument()
    expect(screen.getByText('Finale')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Paris Saint-Germain/ })).toHaveAttribute('href', `/ligue-1/team/${PSG}`)
    expect(screen.queryByRole('link', { name: 'Arsenal' })).not.toBeInTheDocument()
  })

  it('shows extra time and shoot-out in the course, without counting the kicks as goals', () => {
    const { timeline, match } = mapSummary(finalSummary, 'champions-league', finalSummary.header.id)
    expect(match).toMatchObject({ homeScore: 1, awayScore: 1, shootout: { home: 4, away: 3 }, cup: { stage: 'final' } })
    expect(timeline.map((event) => event.kind)).toEqual(['kickoff', 'goal', 'halftime', 'second-half', 'goal', 'extra-time', 'full-time', 'shootout'])
  })
})

it('reads the round from a club schedule, which names it differently', () => {
  const [event] = eventsResponseSchema.parse({ events: [payload.scheduleEvent] }).events!
  expect(mapEvent(event!, 'champions-league')).toMatchObject({ cup: { stage: 'semifinals', leg: 2 }, homeScore: 1, awayScore: 1 })
})
