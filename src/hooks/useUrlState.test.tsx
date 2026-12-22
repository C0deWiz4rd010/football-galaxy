import { StrictMode } from 'react'

import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useUrlState, useUrlText } from './useUrlState'

const SORTS = ['goals', 'assists'] as const
const LEAGUES = ['all', 'bundesliga'] as const

function Page() {
  const [sort, setSort] = useUrlState('sort', SORTS, 'goals')
  const [league, setLeague] = useUrlState('league', LEAGUES, 'all')
  const [text, setText] = useUrlText('q')
  return (
    <>
      <output>{`${sort} ${league}`}</output>
      <input aria-label="q" value={text} onChange={(event) => setText(event.target.value)} />
      <button
        onClick={() => {
          setSort('assists')
          setLeague('bundesliga')
        }}
      >
        both
      </button>
      <button onClick={() => setSort('goals')}>default</button>
    </>
  )
}

// Node's Request rejects jsdom's AbortSignal, which the data router passes along.
const NodeRequest = globalThis.Request
class SignallessRequest extends NodeRequest {
  constructor(input: string | URL | Request, init?: RequestInit) {
    super(input, { ...init, signal: undefined })
  }
}

function open(...entries: string[]) {
  const router = createMemoryRouter(
    [
      { path: '/players', element: <Page /> },
      { path: '/teams', element: <Page /> },
    ],
    { initialEntries: entries },
  )
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
  return router
}

const box = () => screen.getByRole<HTMLInputElement>('textbox')
const type = (value: string) => fireEvent.change(box(), { target: { value } })
const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
  vi.stubGlobal('Request', SignallessRequest)
  vi.useFakeTimers()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('useUrlState', () => {
  it('reads the URL and falls back for unknown values', () => {
    open('/players?sort=assists&league=mls')
    expect(screen.getByRole('status')).toHaveTextContent('assists all')
  })

  it('keeps both changes of one event and other parameters', async () => {
    const router = open('/players?x=1')
    await click('both')
    expect(router.state.location.search).toBe('?x=1&sort=assists&league=bundesliga')
    expect(router.state.historyAction).toBe('REPLACE')
    await click('default')
    expect(router.state.location.search).toBe('?x=1&league=bundesliga')
  })
})

describe('useUrlText', () => {
  it('shows text at once and writes it trimmed after a pause', async () => {
    const router = open('/players')
    type('real ')
    await wait(200)
    expect(router.state.location.search).toBe('')
    await wait(200)
    expect(router.state.location.search).toBe('?q=real')
    expect(box().value).toBe('real ')
    type('')
    await wait(400)
    expect(router.state.location.search).toBe('')
  })

  it('does not lose a filter set while a text write is pending', async () => {
    const router = open('/players')
    type('kane')
    await click('both')
    await wait(400)
    expect(router.state.location.search).toBe('?sort=assists&league=bundesliga&q=kane')
  })

  it('follows the URL on back and forward', async () => {
    const router = open('/players?q=kane')
    await act(() => router.navigate('/players?q=saka'))
    expect(box().value).toBe('saka')
    await act(() => router.navigate(-1))
    expect(box().value).toBe('kane')
    await act(() => router.navigate(1))
    expect(box().value).toBe('saka')
    await wait(1000)
    expect(router.state.location.search).toBe('?q=saka')
  })

  it('drops a pending write when the address changes', async () => {
    const router = open('/players?q=kane')
    type('kan')
    await act(() => router.navigate('/players?q=saka'))
    await wait(1000)
    expect(router.state.location.search).toBe('?q=saka')

    type('sak')
    await act(() => router.navigate('/teams'))
    await wait(1000)
    expect(router.state.location.search).toBe('')
  })
})
