import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { useScoreAnnouncements } from './useScoreAnnouncements'

const match = (homeScore: number): Match => ({
  id: 'm1',
  leagueId: 'premier-league',
  season: '2026-27',
  matchday: 0,
  utcDate: '2026-12-26T15:00Z',
  status: 'LIVE',
  homeTeam: { ...makeTeam(0), name: 'ARS' },
  awayTeam: { ...makeTeam(1), name: 'CHE' },
  homeScore,
  awayScore: 0,
  events: [],
})
const describeMatch = (m: Match) => `${m.homeTeam.name} ${m.homeScore}:${m.awayScore} ${m.awayTeam.name}`

describe('useScoreAnnouncements', () => {
  it('stays quiet on the first data and announces only score changes', () => {
    const { result, rerender } = renderHook(({ matches }) => useScoreAnnouncements(matches, describeMatch), {
      initialProps: { matches: [match(0)] },
    })
    expect(result.current).toBe('')
    rerender({ matches: [match(0)] })
    expect(result.current).toBe('')
    rerender({ matches: [match(1)] })
    expect(result.current).toBe('ARS 1:0 CHE')
  })
})
