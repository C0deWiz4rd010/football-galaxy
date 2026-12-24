import type { Match } from '@/services/types'

import { localDayKey } from './matches'

const SECOND = 1000
const MINUTE = 60 * SECOND

const PROGRESS: Record<Match['status'], number> = { SCHEDULED: 0, POSTPONED: 1, LIVE: 1, FINISHED: 2 }

/**
 * Puts today's scores over the season list. The season list keeps what only it
 * knows (matchday, full club data); status, score and events come from the
 * scores. A finished match never goes back to running because of an older copy.
 */
export function mergeScores(matches: Match[], scores: Match[] | undefined): Match[] {
  if (!scores?.length) return matches
  const byId = new Map(scores.map((match) => [match.id, match]))
  return matches.map((match) => {
    const score = byId.get(match.id)
    if (!score || (match.status === 'FINISHED' && PROGRESS[score.status] < PROGRESS.FINISHED)) return match
    return { ...score, season: match.season, matchday: match.matchday, homeTeam: match.homeTeam, awayTeam: match.awayTeam, venue: score.venue ?? match.venue }
  })
}

/**
 * How soon today's scores are worth asking for again: quickly while a match is
 * running or about to start, rarely before that, never when nothing is left.
 */
export function pollInterval(matches: Match[], now: number): number | false {
  if (matches.some((match) => match.status === 'LIVE')) return 15 * SECOND
  const kickoffs = matches.filter((match) => match.status === 'SCHEDULED').map((match) => Date.parse(match.utcDate))
  if (!kickoffs.length) return false
  const untilSoon = Math.min(...kickoffs) - 15 * MINUTE - now
  // Also covers an overdue kick-off the feed has not marked as running yet.
  if (untilSoon <= 0) return 30 * SECOND
  return Math.max(30 * SECOND, Math.min(5 * MINUTE, untilSoon))
}

/**
 * `pollInterval` for any day. Other days than today are polled only while a
 * match is running (late games past midnight), so a kick-off the feed never
 * marked as started does not poll forever.
 */
export function dayPollInterval(matches: Match[], day: string, now: number): number | false {
  const isToday = day === localDayKey(new Date(now).toISOString())
  return pollInterval(isToday ? matches : matches.filter((match) => match.status === 'LIVE'), now)
}

const TICKER_ORDER: Record<Match['status'], number> = { LIVE: 0, SCHEDULED: 1, FINISHED: 2, POSTPONED: 3 }

/** Running first, then the next kick-offs, then results, latest first. */
export function sortForTicker(matches: Match[]): Match[] {
  return [...matches].sort(
    (a, b) => TICKER_ORDER[a.status] - TICKER_ORDER[b.status] || a.utcDate.localeCompare(b.utcDate) * (a.status === 'FINISHED' ? -1 : 1),
  )
}

/**
 * The one state of a match that all pages show. Today's scoreboard (`scored`)
 * leads, because tables and lists use it too; without it the details are newer
 * than the season list. Whichever source is further along wins, so a finished
 * match never goes back to running.
 */
export function currentMatch(listed: Match | undefined, scored: Match | undefined, details: Match | undefined): Match | undefined {
  const lead = scored && !(details && PROGRESS[details.status] > PROGRESS[scored.status]) ? scored : details
  if (!lead) return listed
  // Without the season list the details still know more than the scoreboard.
  const merged = listed ? mergeScores([listed], [lead])[0]! : lead
  const events = merged.events.length || !hasSameScore(merged, details) ? merged.events : details!.events
  return {
    ...merged,
    // Only the scoreboard knows leg and aggregate of a cup tie.
    ...(merged.cup ? { cup: { ...merged.cup, ...scored?.cup } } : {}),
    venue: merged.venue ?? details?.venue,
    events,
  }
}

const hasSameScore = (match: Match, other: Match | undefined) => other !== undefined && match.homeScore === other.homeScore && match.awayScore === other.awayScore
