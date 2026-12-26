import axe from 'axe-core'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { FavoriteEntry } from '@/contexts/FavoritesContext'
import { dayScoresQuery } from '@/hooks/queries/scores'
import { queryKeys } from '@/services/queryKeys'
import type { CompetitionId, LeagueId, Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'
import { createTestQueryClient, renderRoute } from '@/test/renderWithProviders'

import TodayPage from './TodayPage'

vi.mock('@/services/espn/scores', () => ({ getDayScores: vi.fn(), getMonthScores: vi.fn() }))
const { getDayScores, getMonthScores } = await import('@/services/espn/scores')

const TODAY = '2026-12-22'
const scores = (matches: Match[] = []) => ({ matches, fetchedAt: Date.now(), servedStale: false })
const match = (leagueId: LeagueId, status: Match['status'], extra: Partial<Match> = {}): Match => ({
  id: `${leagueId}-${status}`, leagueId, season: '2026-27', matchday: 0, utcDate: new Date(2026, 11, 22, 15).toISOString(), status,
  homeTeam: makeTeam(0, leagueId), awayTeam: makeTeam(1, leagueId), events: [],
  ...(status === 'LIVE' || status === 'FINISHED' ? { homeScore: 2, awayScore: 1 } : {}), ...(status === 'LIVE' ? { minute: 'HT' } : {}), ...extra,
})
const onlyIn = (leagueId: LeagueId, ...matches: Match[]) => async (asked: CompetitionId) => scores(asked === leagueId ? matches : [])

function Address() {
  const navigate = useNavigate()
  return (
    <>
      <output data-testid="address">{useLocation().search}</output>
      <button onClick={() => navigate(-1)}>history back</button>
    </>
  )
}
const open = (search = '', queryClient = createTestQueryClient()) =>
  renderRoute(<><TodayPage /><Address /></>, { path: '/', url: `/${search}`, queryClient })
const askedMonths = () => [...new Set(vi.mocked(getMonthScores).mock.calls.map(([, month]) => month))]
const star = () => screen.findByRole('button', { name: 'Test Club 1 – Test Club 2 folgen' })
const address = () => screen.getByTestId('address').textContent

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ now: new Date(2026, 11, 22, 16), toFake: ['Date'] })
  vi.mocked(getDayScores).mockResolvedValue(scores())
  vi.mocked(getMonthScores).mockResolvedValue(scores())
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

it('names the league that failed and keeps showing the others', async () => {
  vi.mocked(getDayScores).mockImplementation(async (leagueId) => {
    if (leagueId === 'bundesliga') throw new Error('down')
    return scores(leagueId === 'serie-a' ? [match('serie-a', 'LIVE')] : [])
  })
  const { container } = open()

  expect(await screen.findByText('HZ')).toBeInTheDocument()
  expect(await screen.findByRole('alert')).toHaveTextContent('Gerade nicht erreichbar: Bundesliga')
  expect(getMonthScores).not.toHaveBeenCalled()
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  expect(violations.map((violation) => violation.id)).toEqual([])
})

it('says so when no league can be reached', async () => {
  vi.mocked(getDayScores).mockRejectedValue(new Error('down'))
  open()
  expect(await screen.findByText('Spiele konnten nicht geladen werden')).toBeInTheDocument()
  expect(getMonthScores).not.toHaveBeenCalled()
})

it('moves through the days in the address, with a history entry and other parameters kept', async () => {
  open('?filter=live')
  fireEvent.click(await screen.findByRole('link', { name: 'Nächster Tag' }))
  expect(address()).toBe('?filter=live&date=2026-12-23')
  expect(screen.getByRole('heading', { level: 1, name: 'Morgen' })).toBeInTheDocument()
  await waitFor(() => expect(getDayScores).toHaveBeenCalledWith('serie-a', '2026-12-23'))

  fireEvent.change(screen.getByLabelText('Datum wählen'), { target: { value: '2026-12-26' } })
  fireEvent.keyDown(screen.getByLabelText('Datum wählen'), { key: 'Enter' })
  expect(address()).toBe('?filter=live&date=2026-12-26')
  fireEvent.click(screen.getByText('history back'))
  expect(address()).toBe('?filter=live&date=2026-12-23')
  fireEvent.click(screen.getByRole('link', { name: /^Heute, / }))
  expect(address()).toBe('?filter=live')
})

it('treats an invalid date as today', () => {
  open('?date=2026-02-31')
  expect(screen.getByRole('heading', { level: 1, name: 'Heute' })).toBeInTheDocument()
  expect(getDayScores).toHaveBeenCalledWith('serie-a', TODAY)
})

it('explains an empty live filter and leads back to all matches', async () => {
  vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'SCHEDULED', { utcDate: new Date(2026, 11, 22, 21).toISOString() })))
  open('?filter=live')
  expect(await screen.findByText('Gerade läuft kein Spiel')).toBeInTheDocument()
  expect(screen.getByText(/Nächster Anstoß: .*21:00, Test Club 1 gegen Test Club 2/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Alle Spiele zeigen' }))
  expect(await screen.findByRole('button', { name: /La Liga/ })).toBeInTheDocument()
  expect(address()).toBe('')
})

it('remembers folded leagues', async () => {
  vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'FINISHED')))
  const first = open()
  const toggle = await screen.findByRole('button', { name: /La Liga/ })
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(toggle)
  first.unmount()
  open()
  expect(await screen.findByRole('button', { name: /La Liga/ })).toHaveAttribute('aria-expanded', 'false')
})

it('moves a followed match to the top, once', async () => {
  vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'SCHEDULED')))
  open()
  fireEvent.click(await screen.findByRole('button', { name: 'Test Club 1 – Test Club 2 folgen' }))
  expect(within(screen.getByRole('region', { name: 'Favoriten' })).getByText('15:00')).toBeInTheDocument()
  expect(screen.getAllByText('15:00')).toHaveLength(1)
})

it('offers no star for a finished match', async () => {
  vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'FINISHED')))
  open()
  expect(await screen.findByText('2:1')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /folgen$/ })).not.toBeInTheDocument()
})

it('shows the next match day with a countdown on a day without matches', async () => {
  const next = match('bundesliga', 'SCHEDULED', { utcDate: new Date(2026, 11, 24, 18).toISOString() })
  vi.mocked(getMonthScores).mockImplementation(async (leagueId, month) => {
    if (leagueId === 'ligue-1') throw new Error('down')
    if (month !== '202612') return scores()
    return scores(leagueId === 'bundesliga' ? [next, match('bundesliga', 'FINISHED', { utcDate: new Date(2026, 11, 20, 18).toISOString() })] : [])
  })
  open()
  expect(await screen.findByRole('heading', { name: /Weiter geht’s am Donnerstag, 24. Dezember/ })).toBeInTheDocument()
  expect(screen.getByText('Anstoß in 2 T. 2 Std.')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Ligue 1')
  expect(screen.getByRole('link', { name: 'Letzter Spieltag' })).toHaveAttribute('href', '/?date=2026-12-20')
  fireEvent.click(screen.getByRole('link', { name: 'Nächster Spieltag' }))
  expect(address()).toBe('?date=2026-12-24')
  expect(askedMonths()).toEqual(['202612'])
})

it('highlights a new goal, but neither the first score nor a kick-off', async () => {
  const running = (extra: Partial<Match>) => scores([match('la-liga', 'LIVE', { id: 'm', ...extra })])
  vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'SCHEDULED', { id: 'm' })))
  const { queryClient } = open()
  await screen.findByText('15:00')
  const update = (data: ReturnType<typeof scores>) => act(async () => queryClient.setQueryData(queryKeys.scores('la-liga', TODAY), data))

  await update(running({ homeScore: 0, awayScore: 0 }))
  expect(await screen.findByText('0:0')).not.toHaveClass('fg-goal')
  expect(screen.queryByText(/^Tor: /)).not.toBeInTheDocument()
  await update(running({ homeScore: 1, awayScore: 0 }))
  expect(await screen.findByText('1:0')).toHaveClass('fg-goal')
})

it('compares scores per league, never with a saved copy', async () => {
  const live = (leagueId: LeagueId, homeScore: number) => match(leagueId, 'LIVE', { homeScore, awayScore: 0 })
  const opened = Date.now()
  vi.mocked(getDayScores).mockImplementation(() => new Promise(() => {}))
  const queryClient = createTestQueryClient()
  const put = (leagueId: LeagueId, homeScore: number, fetchedAt: number) =>
    queryClient.setQueryData(queryKeys.scores(leagueId, TODAY), { matches: [live(leagueId, homeScore)], fetchedAt, servedStale: false })
  put('la-liga', 0, opened - 3_600_000)
  put('serie-a', 0, opened - 3_600_000)
  open('', queryClient)
  expect(await screen.findAllByText('0:0')).toHaveLength(2)

  // Serie A keeps its old copy: La Liga still gets a baseline and then its goal.
  await act(async () => put('la-liga', 2, opened))
  expect(await screen.findByText('2:0')).not.toHaveClass('fg-goal')
  await act(async () => put('la-liga', 3, opened + 15_000))
  expect(await screen.findByText('3:0')).toHaveClass('fg-goal')
  expect(screen.getByText('Tor: Test Club 1 3:0 Test Club 2', { exact: false })).toBeInTheDocument()
  await act(async () => put('serie-a', 4, opened + 20_000))
  expect(await screen.findByText('4:0')).not.toHaveClass('fg-goal')
  // Back after ten minutes in a hidden tab: the goal is old news.
  await act(async () => put('serie-a', 5, opened + 620_000))
  expect(await screen.findByText('5:0')).not.toHaveClass('fg-goal')
})

it('keeps a match that runs past midnight, but not the finished ones of yesterday', async () => {
  vi.setSystemTime(new Date(2026, 11, 23, 0, 20))
  const late = new Date(2026, 11, 22, 23).toISOString()
  const yesterday = [match('la-liga', 'LIVE', { utcDate: late, minute: "78'" }), match('la-liga', 'FINISHED', { homeScore: 5, awayScore: 5 })]
  vi.mocked(getDayScores).mockImplementation(async (leagueId, day) => scores(leagueId === 'la-liga' && day === TODAY ? yesterday : []))
  open('?filter=live')
  expect(await screen.findByText("78'")).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Heute' })).toBeInTheDocument()
  expect(screen.queryByText('5:5')).not.toBeInTheDocument()
  expect(getMonthScores).not.toHaveBeenCalled()
})

it('asks again for yesterday when that failed after midnight', () => {
  const intervalAt = (hour: number, day: string) => {
    vi.setSystemTime(new Date(2026, 11, 23, hour, 20))
    const { refetchInterval } = dayScoresQuery('la-liga', day)
    return typeof refetchInterval === 'function' ? refetchInterval({ state: { status: 'error' } } as never) : refetchInterval
  }
  expect([intervalAt(0, '2026-12-22'), intervalAt(0, '2026-12-20'), intervalAt(12, '2026-12-22'), intervalAt(12, '2026-12-23')]).toEqual([60_000, false, false, 60_000])
})

it('does not claim that nothing is running while a league is missing', async () => {
  vi.mocked(getDayScores).mockImplementation(async (leagueId) => {
    if (leagueId === 'bundesliga') throw new Error('down')
    return scores(leagueId === 'la-liga' ? [match('la-liga', 'FINISHED', { homeScore: 1, awayScore: 0 })] : [])
  })
  open('?filter=live')
  expect(await screen.findByText('In den erreichbaren Ligen nichts gefunden')).toBeInTheDocument()
  expect(screen.queryByText('Gerade läuft kein Spiel')).not.toBeInTheDocument()
})

it('does not ask for yesterday during the day', async () => {
  open()
  await waitFor(() => expect(getMonthScores).toHaveBeenCalled())
  expect(new Set(vi.mocked(getDayScores).mock.calls.map(([, day]) => day))).toEqual(new Set([TODAY]))
})

it('searches month by month until a match day turns up', async () => {
  vi.mocked(getMonthScores).mockImplementation(async (leagueId, month) =>
    scores(leagueId === 'serie-a' && month === '202702' ? [match('serie-a', 'SCHEDULED', { utcDate: new Date(2027, 1, 6, 18).toISOString() })] : []),
  )
  open()
  expect(await screen.findByRole('heading', { name: /Samstag, 6. Februar/ })).toBeInTheDocument()
  // One league only: named once above the rows.
  expect(screen.getByRole('heading', { name: 'Serie A' })).toBeInTheDocument()
  expect(askedMonths()).toEqual(['202612', '202701', '202702'])
})

it('stops searching after three more months', async () => {
  open()
  expect(await screen.findByText('Auch in den drei Monaten danach ist noch nichts angesetzt.')).toBeInTheDocument()
  expect(askedMonths()).toEqual(['202612', '202701', '202702', '202703'])
})

describe('a league that failed on an otherwise empty day', () => {
  beforeEach(() => {
    vi.mocked(getDayScores).mockImplementation(async (leagueId) => {
      if (leagueId === 'bundesliga') throw new Error('down')
      return scores()
    })
  })

  it('shows its matches from the month list, without a live score', async () => {
    vi.mocked(getMonthScores).mockImplementation(async (leagueId, month) =>
      scores(leagueId === 'bundesliga' && month === '202612' ? [match('bundesliga', 'LIVE')] : []),
    )
    open()
    expect(await screen.findByRole('heading', { name: 'Spiele laut Spielplan' })).toBeInTheDocument()
    expect(screen.getByText('15:00')).toBeInTheDocument()
    expect(screen.queryByText('2:1')).not.toBeInTheDocument()
    expect(screen.queryByText('Heute keine Spiele.')).not.toBeInTheDocument()
  })

  it('does not claim that there are no matches', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Keine Spiele in den erreichbaren Ligen.' })).toBeInTheDocument()
    expect(screen.queryByText('Heute keine Spiele.')).not.toBeInTheDocument()
  })
})

describe('focus', () => {
  it('stays on the star when its row moves, and goes to the heading when the row is gone', async () => {
    vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'SCHEDULED')))
    open()
    const before = await star()
    before.focus()
    fireEvent.click(before)
    const after = await star()
    expect(after).not.toBe(before)
    expect(after).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: /^Favoriten/ }))
    await waitFor(() => expect(address()).toBe('?filter=favorites'))
    ;(await star()).focus()
    fireEvent.click(await star())
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('moves to the heading when the used link or button disappears', async () => {
    vi.mocked(getDayScores).mockImplementation(onlyIn('la-liga', match('la-liga', 'FINISHED')))
    open('?filter=live&date=2026-12-26')
    const back = screen.getByRole('link', { name: 'Zu heute' })
    back.focus()
    fireEvent.click(back)
    expect(screen.getByRole('heading', { level: 1, name: 'Heute' })).toHaveFocus()

    const showAll = await screen.findByRole('button', { name: 'Alle Spiele zeigen' })
    showAll.focus()
    fireEvent.click(showAll)
    await waitFor(() => expect(showAll).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })
})

describe('typing a date', () => {
  beforeEach(() => {
    // So far only Date is fake; faking more needs a fresh start.
    vi.useRealTimers()
    vi.useFakeTimers({ now: new Date(2026, 11, 22, 16) })
  })
  const type = (value: string) => fireEvent.change(screen.getByLabelText('Datum wählen'), { target: { value } })
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  it('opens only the day that is left after a pause', async () => {
    open()
    type('2026-12-02')
    await wait(300)
    type('2026-12-26')
    await wait(500)
    expect(address()).toBe('')
    await wait(200)
    expect(address()).toBe('?date=2026-12-26')
    expect(vi.mocked(getDayScores).mock.calls.map(([, day]) => day)).not.toContain('2026-12-02')
  })

  it('opens it at once on leaving the field, and drops it when another day is chosen', async () => {
    open()
    type('2026-12-26')
    fireEvent.blur(screen.getByLabelText('Datum wählen'))
    expect(address()).toBe('?date=2026-12-26')

    type('2026-12-02')
    fireEvent.click(screen.getByRole('link', { name: 'Nächster Tag' }))
    await wait(1_000)
    expect(address()).toBe('?date=2026-12-27')
  })

  it('never requests days that were only passed', async () => {
    open()
    for (let step = 0; step < 4; step++) fireEvent.click(screen.getByRole('link', { name: 'Nächster Tag' }))
    await wait(1_000)
    expect(new Set(vi.mocked(getDayScores).mock.calls.map(([, day]) => day))).toEqual(new Set([TODAY, '2026-12-26']))
  })
})

it('does not claim that favourites have no match while their league is missing', async () => {
  const follow = (key: 'teams' | 'matches', entry: FavoriteEntry) => localStorage.setItem('football-favorites-v2', JSON.stringify({ [key]: [entry] }))
  vi.mocked(getDayScores).mockImplementation(async (leagueId) => {
    if (leagueId === 'bundesliga') throw new Error('down')
    return scores(leagueId === 'la-liga' ? [match('la-liga', 'FINISHED')] : [])
  })
  follow('teams', { id: '900', leagueId: 'bundesliga', name: 'FC Bayern' })
  const first = open('?filter=favorites')
  expect(await screen.findByText('Spiele deiner Favoriten fehlen vielleicht')).toBeInTheDocument()
  first.unmount()

  follow('matches', { id: '901', leagueId: 'serie-a', name: 'A – B', utcDate: new Date(2026, 11, 23).toISOString() })
  open('?filter=favorites')
  expect(await screen.findByText('Keiner deiner Favoriten spielt an diesem Tag.')).toBeInTheDocument()
})

it('invites to choose clubs until one is followed', () => {
  const first = open()
  expect(screen.getByRole('button', { name: 'Klubs wählen' })).toBeInTheDocument()
  first.unmount()
  localStorage.setItem('football-favorites-v2', JSON.stringify({ teams: [{ id: '900', leagueId: 'bundesliga', name: 'FC Bayern' }] }))
  open()
  expect(screen.queryByRole('button', { name: 'Klubs wählen' })).not.toBeInTheDocument()
})
