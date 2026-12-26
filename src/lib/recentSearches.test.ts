import { beforeEach, describe, expect, it, vi } from 'vitest'

import { addRecentPick, clearRecentPicks, readRecentPicks, type RecentPick } from './recentSearches'

const pick = (id: string, kind: RecentPick['kind'] = 'team'): RecentPick => ({ kind, id, leagueId: 'bundesliga', name: `Name ${id}` })

beforeEach(() => localStorage.clear())

describe('recent searches', () => {
  it('keeps the six newest picks, each once', () => {
    let picks: RecentPick[] = []
    for (const id of ['1', '2', '3', '4', '5', '6', '7', '3']) picks = addRecentPick(picks, pick(id))
    expect(picks.map((item) => item.id)).toEqual(['3', '7', '6', '5', '4', '2'])
    expect(readRecentPicks()).toEqual(picks)
  })

  it('treats a club and a player with the same id as different', () => {
    expect(addRecentPick([pick('1')], pick('1', 'player'))).toHaveLength(2)
  })

  it('ignores broken or foreign stored data', () => {
    localStorage.setItem('fg-recent-searches', '{oops')
    expect(readRecentPicks()).toEqual([])
    localStorage.setItem('fg-recent-searches', JSON.stringify([null, { ...pick('1'), leagueId: 'mls' }, pick('2'), pick('2')]))
    expect(readRecentPicks()).toEqual([pick('2')])
  })

  it('works without storage', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(addRecentPick([], pick('1'))).toEqual([pick('1')])
    set.mockRestore()
  })

  it('clears', () => {
    addRecentPick([], pick('1'))
    clearRecentPicks()
    expect(readRecentPicks()).toEqual([])
  })
})
