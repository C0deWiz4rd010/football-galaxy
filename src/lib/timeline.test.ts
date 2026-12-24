import { expect, it } from 'vitest'

import type { TimelineEvent } from '@/services/types'

import { playerMarks, withRunningScore } from './timeline'

const event = (id: string, kind: TimelineEvent['kind'], extra: Partial<TimelineEvent> = {}): TimelineEvent => ({ id, kind, minute: `${id}'`, ...extra })
const course = [
  event('1', 'kickoff'),
  event('10', 'goal', { side: 'home', player: { id: 'a', name: 'A' } }),
  event('45', 'halftime'),
  event('60', 'substitution', { side: 'home', player: { id: 'b', name: 'B' }, related: { id: 'a', name: 'A' } }),
  event('70', 'goal', { side: 'home', goalKind: 'own', player: { id: 'c', name: 'C' } }),
]

it('counts the score along, but only when the events explain the result', () => {
  expect(withRunningScore(course, { homeScore: 2, awayScore: 0 }).map((item) => item.score)).toEqual([undefined, '1:0', '1:0', undefined, '2:0'])
  expect(withRunningScore(course, { homeScore: 3, awayScore: 0 }).every((item) => item.score === undefined)).toBe(true)
})

it('collects goals and substitutions per player, own goals apart', () => {
  const marks = playerMarks(course)
  expect(marks.get('a')).toMatchObject({ goals: 1, off: "60'" })
  expect(marks.get('b')).toMatchObject({ goals: 0, on: "60'" })
  expect(marks.get('c')).toMatchObject({ goals: 0, ownGoals: 1 })
})
