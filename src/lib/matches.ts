import type { Match } from '@/services/types'

/** Calendar day of a kick-off in the visitor's time zone, as `YYYY-MM-DD`. */
export function localDayKey(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export interface SplitMatches {
  /** Running and open matches, next first. */
  upcoming: Match[]
  /** Finished matches, latest first. */
  results: Match[]
  /** Called off without a new date: never "the next match". */
  calledOff: Match[]
}

export function splitMatches(matches: Match[]): SplitMatches {
  const sorted = [...matches].sort((a, b) => a.utcDate.localeCompare(b.utcDate))
  return {
    upcoming: sorted.filter((match) => match.status === 'LIVE' || match.status === 'SCHEDULED'),
    results: sorted.filter((match) => match.status === 'FINISHED').reverse(),
    calledOff: sorted.filter((match) => match.status === 'POSTPONED'),
  }
}
