import { describe, expect, it } from 'vitest'

import { makePlayer } from '@/test/fixtures'

import { playerTraits } from './player-ratings'

describe('playerTraits', () => {
  it('describes a scorer from the season totals, with at most three words', () => {
    const traits = playerTraits(makePlayer({ age: 20, stats: { appearances: 10, starts: 10, goals: 9, assists: 5 } }))
    expect(traits).toEqual(['Clinical Finisher', 'Chance Creator', 'Workhorse'])
  })

  it('needs a few appearances before it calls a defender composed', () => {
    const defender = (appearances: number) => makePlayer({ position: 'DF', stats: { appearances, starts: 0, goals: 0, assists: 0, yellowCards: 0 } })
    expect(playerTraits(defender(0))).toEqual([])
    expect(playerTraits(defender(8))).toEqual(['Composed Defender'])
  })
})
