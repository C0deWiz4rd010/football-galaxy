import type { ReactNode } from 'react'

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { FavoritesProvider, useFavoritesContext, type FavoriteEntry, type FollowedMatch } from './FavoritesContext'

const KEY = 'football-favorites-v2'
const DAY = 24 * 3_600_000

const club = (id: string): FavoriteEntry => ({ id, leagueId: 'bundesliga', name: `Klub ${id}` })
const wrapper = ({ children }: { children: ReactNode }) => <FavoritesProvider>{children}</FavoritesProvider>
const load = (stored?: unknown) => {
  if (stored !== undefined) localStorage.setItem(KEY, typeof stored === 'string' ? stored : JSON.stringify(stored))
  return renderHook(useFavoritesContext, { wrapper }).result
}
const ids = (entries: FollowedMatch[]) => entries.map((entry) => entry.id)

beforeEach(() => localStorage.clear())

describe('FavoritesContext', () => {
  it('loads data stored before matches could be followed', () => {
    const result = load({ teams: [club('1')], players: [club('p1')] })
    expect(ids(result.current.teams)).toEqual(['1'])
    expect(ids(result.current.players)).toEqual(['p1'])
    expect(result.current.matches).toEqual([])
  })

  it.each(['{broken', 'null', '[]', '"text"', '{"teams":5}'])('starts empty with corrupt data: %s', (stored) => {
    const result = load(stored)
    expect(result.current.teams).toEqual([])
    act(() => result.current.toggle('team', club('1')))
    expect(result.current.isFavorite('team', '1')).toBe(true)
  })

  it('drops damaged parts and keeps the rest', () => {
    const result = load({ teams: [club('1'), null, { id: 2 }, { ...club('3'), leagueId: 'gone' }], players: 'x', matches: {} })
    expect(ids(result.current.teams)).toEqual(['1'])
    expect(result.current.players).toEqual([])
  })

  it('moves an entry, stops at both ends and stores the order', () => {
    const result = load({ teams: ['1', '2', '3'].map(club) })
    act(() => result.current.move('team', '3', -1))
    expect(ids(result.current.teams)).toEqual(['1', '3', '2'])
    act(() => result.current.move('team', '1', -1))
    act(() => result.current.move('team', '2', 1))
    act(() => result.current.move('team', 'unknown', 1))
    expect(ids(result.current.teams)).toEqual(['1', '3', '2'])
    act(() => result.current.move('team', '1', 1))
    expect(ids(JSON.parse(localStorage.getItem(KEY)!).teams)).toEqual(['3', '1', '2'])
  })

  describe('followed matches', () => {
    const at = (offset: number) => new Date(Date.now() + offset).toISOString()
    const match = (id: string, offset: number) => ({ ...club(id), utcDate: at(offset) })

    it('keeps a match past its stored date, which may be a postponed one', () => {
      const result = load({ matches: [match('gone', -301 * DAY), match('old', -40 * DAY), match('next', DAY), club('undated')] })
      expect(ids(result.current.matches)).toEqual(['old', 'next'])
    })

    it('drops a match only when it is finished and its current kick-off is days ago', () => {
      const result = load({ matches: ['postponed', 'recent', 'played'].map((id) => match(id, -10 * DAY)) })
      act(() => {
        result.current.syncMatch({ id: 'postponed', utcDate: at(-10 * DAY), status: 'POSTPONED' })
        result.current.syncMatch({ id: 'recent', utcDate: at(-2 * DAY), status: 'FINISHED' })
        result.current.syncMatch({ id: 'played', utcDate: at(-4 * DAY), status: 'FINISHED' })
      })
      expect(ids(result.current.matches)).toEqual(['postponed', 'recent'])
    })

    it('stores a moved kick-off once', () => {
      const result = load({ matches: [match('m1', -10 * DAY)] })
      const moved = { id: 'm1', utcDate: at(30 * DAY), status: 'SCHEDULED' as const }
      act(() => result.current.syncMatch(moved))
      expect(JSON.parse(localStorage.getItem(KEY)!).matches[0]).toMatchObject({ name: 'Klub m1', utcDate: moved.utcDate })

      const { matches } = result.current
      const write = vi.spyOn(Storage.prototype, 'setItem')
      act(() => {
        result.current.syncMatch(moved)
        result.current.syncMatch({ ...moved, id: 'unknown' })
      })
      expect(result.current.matches).toBe(matches)
      expect(write).not.toHaveBeenCalled()
      write.mockRestore()
    })
  })
})
