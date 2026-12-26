import { describe, expect, it } from 'vitest'

import bundesliga from '@/data/matchdays/bundesliga.json'
import { leagues } from '@/lib/leagues'
import type { Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { loadMatchdays, withMatchdays } from './matchdays'

const SEASON = bundesliga.season

describe('matchday files', () => {
  it.each(leagues.map(({ id }) => id))('%s: every pairing once, every club once per matchday', async (leagueId) => {
    const index = await loadMatchdays(leagueId, SEASON)
    const clubs = new Set(Object.keys(index).flatMap((pairing) => pairing.split('-')))
    expect(Object.keys(index)).toHaveLength(clubs.size * (clubs.size - 1))
    const played = new Map<number, string[]>()
    for (const [pairing, matchday] of Object.entries(index)) played.set(matchday, [...(played.get(matchday) ?? []), ...pairing.split('-')])
    expect(played.size).toBe((clubs.size - 1) * 2)
    for (const ids of played.values()) expect(new Set(ids).size).toBe(clubs.size)
  })

  it('is not used for another season', async () => {
    expect(await loadMatchdays('bundesliga', SEASON + 1)).toEqual({})
  })
})

it('numbers matches by their pairing, separately for home and away', () => {
  const [home, away] = [makeTeam(0), makeTeam(1)]
  const match = (homeTeam: typeof home, awayTeam: typeof home): Match => ({
    id: homeTeam.id, leagueId: 'la-liga', season: '2026-27', matchday: 0, utcDate: '2026-09-19T14:00:00Z', status: 'SCHEDULED', homeTeam, awayTeam, events: [],
  })
  const matches = [match(home, away), match(away, home)]
  expect(withMatchdays(matches, { [`${home.id}-${away.id}`]: 4, [`${away.id}-${home.id}`]: 23 }).map(({ matchday }) => matchday)).toEqual([4, 23])
  expect(withMatchdays(matches, undefined)).toBe(matches)
  expect(withMatchdays(matches, {})[0]!.matchday).toBe(0)
})
