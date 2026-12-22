import { describe, expect, it } from 'vitest'

import type { Team } from '@/services/types'
import payload from '@/test/payloads/espn/scoreboard-events.json'

import { mapEvent } from './mapMatch'
import { eventSchema } from './schemas'

/** Real ESPN events (December 2026, May 2026). */
function mapReal(key: 'openDate' | 'ownGoal' | 'penalty' | 'redCard' | 'abandoned') {
  const event = eventSchema.parse(payload[key])
  const teams = new Map(
    event.competitions![0]!.competitors!.map((side) => [side.id!, { id: side.id!, leagueId: 'bundesliga', name: side.team!.displayName!, shortName: '', crest: '' } satisfies Team]),
  )
  return mapEvent(event, 'bundesliga', teams, { withEvents: true })!
}

const goals = (match: ReturnType<typeof mapReal>, side: 'home' | 'away') => match.events.filter((event) => event.type === 'goal' && event.side === side).length

describe('real ESPN events', () => {
  it('marks a fixture without a confirmed kick-off', () => {
    expect(mapReal('openDate')).toMatchObject({ status: 'SCHEDULED', timeTbd: true })
    expect(mapReal('ownGoal').timeTbd).toBeUndefined()
  })

  it('counts an own goal for the team that benefits and marks it', () => {
    const match = mapReal('ownGoal')
    expect(match.events.some((event) => event.goalKind === 'own')).toBe(true)
    expect([goals(match, 'home'), goals(match, 'away')]).toEqual([match.homeScore, match.awayScore])
  })

  it('marks penalties and red cards', () => {
    expect(mapReal('penalty').events.some((event) => event.goalKind === 'penalty')).toBe(true)
    expect(mapReal('redCard').events.some((event) => event.type === 'red')).toBe(true)
  })

  it('reports an abandoned match as such, without a result', () => {
    const match = mapReal('abandoned')
    expect(match).toMatchObject({ status: 'POSTPONED', calledOff: 'abandoned' })
    expect(match.homeScore).toBeUndefined()
  })
})
