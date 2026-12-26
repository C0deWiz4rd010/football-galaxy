import { expect, it } from 'vitest'

import type { Match } from '@/services/types'
import { makeLeagueSummary, makeTeam } from '@/test/fixtures'

import { featuredMatch } from './featuredMatch'

const now = new Date(2026, 11, 22, 12).getTime()
const { standings } = makeLeagueSummary('premier-league', 8)
const game = (id: string, day: number, home: number, away: number, status: Match['status'] = 'SCHEDULED'): Match => ({
  id, leagueId: 'premier-league', season: '2026-27', matchday: 1, utcDate: new Date(2026, 11, day, 18).toISOString(), status, homeTeam: makeTeam(home), awayTeam: makeTeam(away), events: [],
})
const followed = (...teams: string[]) => ({ teams: new Set(teams), matches: new Set<string>() })
const pick = (matches: Match[], ...teams: string[]) => featuredMatch(matches, standings, followed(...teams), now)?.id

it('prefers running, then followed, then the best places', () => {
  const today = [game('low', 22, 6, 7), game('top', 22, 0, 1), game('mid', 22, 2, 3)]
  expect(pick(today)).toBe('top')
  expect(pick(today, makeTeam(7).id)).toBe('low')
  expect(pick([...today, game('live', 21, 4, 5, 'LIVE')], makeTeam(7).id)).toBe('live')
})

it('falls back to the next, then the last match day, never to a called-off match', () => {
  const last = game('last', 20, 4, 5, 'FINISHED')
  expect(pick([last, game('off', 22, 0, 1, 'POSTPONED'), game('next', 24, 2, 3), game('later', 25, 0, 1)])).toBe('next')
  expect(pick([last])).toBe('last')
  expect(pick([])).toBeUndefined()
})
