import type { Match, TimelineEvent } from '@/services/types'

export interface ScoredEvent {
  event: TimelineEvent
  /** Score right after the event; absent when the events do not add up to the match's score. */
  score?: string
}

/** The course of a match with the score at every goal and break. */
export function withRunningScore(timeline: TimelineEvent[], match: Pick<Match, 'homeScore' | 'awayScore'>): ScoredEvent[] {
  let home = 0
  let away = 0
  const scored = timeline.map((event) => {
    if (event.kind === 'goal' && event.side === 'home') home += 1
    if (event.kind === 'goal' && event.side === 'away') away += 1
    const showsScore = event.kind === 'goal' || event.kind === 'halftime' || event.kind === 'extra-time' || event.kind === 'full-time'
    return { event, score: showsScore ? `${home}:${away}` : undefined }
  })
  return home === match.homeScore && away === match.awayScore ? scored : timeline.map((event) => ({ event }))
}

export interface PlayerMarks {
  goals: number
  ownGoals: number
  yellow: boolean
  red: boolean
  /** Minute the player came on or went off. */
  on?: string
  off?: string
}

/** What happened to each player, for the line-up. */
export function playerMarks(timeline: TimelineEvent[]): Map<string, PlayerMarks> {
  const marks = new Map<string, PlayerMarks>()
  const of = (id: string) => {
    const found = marks.get(id) ?? { goals: 0, ownGoals: 0, yellow: false, red: false }
    marks.set(id, found)
    return found
  }
  for (const { kind, player, related, minute, goalKind } of timeline) {
    if (player?.id) {
      const mark = of(player.id)
      if (kind === 'goal') mark[goalKind === 'own' ? 'ownGoals' : 'goals'] += 1
      if (kind === 'yellow') mark.yellow = true
      if (kind === 'red') mark.red = true
      if (kind === 'substitution') mark.on = minute
    }
    if (kind === 'substitution' && related?.id) of(related.id).off = minute
  }
  return marks
}
