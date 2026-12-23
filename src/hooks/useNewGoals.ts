import { useEffect, useRef, useState } from 'react'

import type { ScoreBoard } from '@/hooks/queries/scores'
import type { Match } from '@/services/types'

const HIGHLIGHT_MS = 8_000

/**
 * Longest time between two updates that still counts as watching live (running
 * matches are polled every 15 s, failed loads retried after 60 s). After a
 * longer gap (saved copy, hidden tab, another day) the goals in between are no
 * news, so the new score only becomes the next baseline.
 */
const LIVE_GAP_MS = 2 * 60_000

/** Before kick-off there is no score: 0, so that 0:0 at kick-off is no goal. */
const goalsOf = (match: Match) => (match.homeScore ?? 0) + (match.awayScore ?? 0)

/** Ids of matches with a goal in the last seconds, by comparing each update with the one before. */
export function useNewGoals({ matches, leagueFetchedAt }: Pick<ScoreBoard, 'matches' | 'leagueFetchedAt'>): ReadonlySet<string> {
  const seen = useRef(new Map<string, { goals: number; at: number }>())
  const [scored, setScored] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    const before = seen.current
    const updates = matches.map((match) => ({ id: match.id, goals: goalsOf(match), at: leagueFetchedAt[match.leagueId] ?? 0 }))
    seen.current = new Map([...before, ...updates.map((update) => [update.id, update] as const)])
    const news = updates
      .filter(({ id, goals, at }) => {
        const last = before.get(id)
        return last && goals > last.goals && at - last.at <= LIVE_GAP_MS
      })
      .map(({ id }) => id)
    if (news.length) setScored((current) => new Set([...current, ...news]))
  }, [matches, leagueFetchedAt])

  useEffect(() => {
    if (!scored.size) return
    const timer = window.setTimeout(() => setScored(new Set()), HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [scored])

  return scored
}
