import type { Player, PlayerMatch } from '@/services/types'

import type { FormLabel } from './player-ratings'

/** Form looks at this many appearances. */
export const FORM_MATCHES = 5

/** The formula, also shown to the reader: points per appearance, kept between 0 and 100. */
export const FORM_POINTS = {
  base: 40,
  win: 15,
  draw: 5,
  goal: 25,
  assist: 15,
  /** A shot on target that did not go in. */
  shotOnTarget: 5,
  /** Goalkeepers only. */
  save: 3,
  /** Goalkeepers and defenders, when the team concedes nothing. */
  cleanSheet: 15,
  yellowCard: -5,
  redCard: -25,
} as const

export interface PlayerForm {
  /** Average of the points below, 0–100. */
  score: number
  label: FormLabel
  /** The appearances counted, latest first. */
  matches: Array<{ match: PlayerMatch; points: number }>
}

export function matchPoints(match: PlayerMatch, position: Player['position']): number {
  const points = FORM_POINTS
  const isBack = position === 'GK' || position === 'DF'
  const total =
    points.base +
    (match.goalsFor > match.goalsAgainst ? points.win : match.goalsFor === match.goalsAgainst ? points.draw : 0) +
    match.goals * points.goal +
    match.assists * points.assist +
    Math.max(0, (match.shotsOnTarget ?? 0) - match.goals) * points.shotOnTarget +
    (position === 'GK' ? (match.saves ?? 0) * points.save : 0) +
    (isBack && match.goalsAgainst === 0 ? points.cleanSheet : 0) +
    match.yellowCards * points.yellowCard +
    match.redCards * points.redCard
  return Math.min(100, Math.max(0, total))
}

const labelFor = (score: number): FormLabel => (score >= 75 ? 'Top Form' : score >= 60 ? 'In Form' : score >= 45 ? 'Steady' : 'Cold')

/** Form from the last five appearances; undefined without any. */
export function playerForm(matches: PlayerMatch[], position: Player['position']): PlayerForm | undefined {
  const recent = [...matches]
    .sort((a, b) => b.utcDate.localeCompare(a.utcDate))
    .slice(0, FORM_MATCHES)
    .map((match) => ({ match, points: matchPoints(match, position) }))
  if (!recent.length) return undefined
  const score = Math.round(recent.reduce((sum, { points }) => sum + points, 0) / recent.length)
  return { score, label: labelFor(score), matches: recent }
}
