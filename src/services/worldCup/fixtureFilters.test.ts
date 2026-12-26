import { expect, it } from 'vitest'

import { filterWorldCupFixtures } from '@/features/world-cup/utils'
import payload from '@/test/payloads/espn/world-cup.json'

import { mapFixture, type EspnWorldCupEvent } from './espnProvider'

it('filters by status, group, team and search text, also in the shown language', () => {
  const fixtures = (payload.events as EspnWorldCupEvent[]).map(mapFixture)
  const mexico = fixtures.flatMap(({ homeTeam, awayTeam }) => [homeTeam, awayTeam]).find((team) => team.code === 'MEX')!
  const all = { search: '', status: 'all', group: 'all', stage: 'all', teamId: 'all' } as const
  expect(filterWorldCupFixtures(fixtures, { ...all, search: 'mexico', status: 'finished', group: 'A', teamId: mexico.id })).toHaveLength(3)
  expect(filterWorldCupFixtures(fixtures, { ...all, status: 'live' })).toHaveLength(0)
  expect(filterWorldCupFixtures(fixtures, { ...all, stage: 'round-of-32' })).toHaveLength(16)
  expect(filterWorldCupFixtures(fixtures, { ...all, search: 'deutschland' }, ({ homeTeam }) => (homeTeam.code === 'GER' ? 'Deutschland' : ''))).not.toHaveLength(0)
})
