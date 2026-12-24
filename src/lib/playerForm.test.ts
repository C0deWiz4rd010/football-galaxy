import { describe, expect, it } from 'vitest'

import { makeTeam } from '@/test/fixtures'
import type { PlayerMatch } from '@/services/types'

import { FORM_POINTS, matchPoints, playerForm } from './playerForm'

const match = (day: number, overrides: Partial<PlayerMatch> = {}): PlayerMatch => ({
  matchId: String(day),
  utcDate: `2026-10-${String(day).padStart(2, '0')}T15:00:00.000Z`,
  isHome: true,
  opponent: makeTeam(1),
  goalsFor: 1,
  goalsAgainst: 1,
  goals: 0,
  assists: 0,
  yellowCards: 0,
  redCards: 0,
  ...overrides,
})

describe('matchPoints', () => {
  it('adds up the published formula', () => {
    // Base, win, goal, assist, two more shots on target, yellow card.
    expect(matchPoints(match(1, { goalsFor: 3, goals: 1, assists: 1, shotsOnTarget: 3, yellowCards: 1 }), 'FW')).toBe(40 + 15 + 25 + 15 + 10 - 5)
    expect(matchPoints(match(1, { goalsFor: 0, redCards: 1 }), 'MF')).toBe(40 - 25)
  })

  it('counts clean sheets for the back and saves for the goalkeeper only', () => {
    const shutout = match(1, { goalsFor: 1, goalsAgainst: 0, saves: 4 })
    const win = FORM_POINTS.base + FORM_POINTS.win
    expect(matchPoints(shutout, 'FW')).toBe(win)
    expect(matchPoints(shutout, 'DF')).toBe(win + FORM_POINTS.cleanSheet)
    expect(matchPoints(shutout, 'GK')).toBe(win + FORM_POINTS.cleanSheet + 4 * FORM_POINTS.save)
  })

  it('stays between 0 and 100', () => {
    expect(matchPoints(match(1, { goalsFor: 6, goals: 5 }), 'FW')).toBe(100)
    expect(matchPoints(match(1, { goalsFor: 0, yellowCards: 9 }), 'FW')).toBe(0)
  })
})

describe('playerForm', () => {
  it('averages the latest five appearances, whatever the season before them looked like', () => {
    const early = [1, 2, 3].map((day) => match(day, { goalsFor: 4, goals: 3 }))
    const recent = [11, 12, 13, 14, 15].map((day) => match(day, { goalsFor: 0 }))
    const form = playerForm([...early, ...recent], 'FW')
    expect(form).toMatchObject({ score: FORM_POINTS.base, label: 'Cold' })
    expect(form?.matches.map((item) => item.match.matchId)).toEqual(['15', '14', '13', '12', '11'])
  })

  it('works with fewer matches and says nothing without any', () => {
    expect(playerForm([match(1, { goalsFor: 2, goals: 2 })], 'FW')?.matches).toHaveLength(1)
    expect(playerForm([], 'FW')).toBeUndefined()
  })
})
