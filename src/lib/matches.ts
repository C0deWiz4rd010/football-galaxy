import type { Match } from '@/services/types'

/** Calendar day of a kick-off in the visitor's time zone, as `YYYY-MM-DD`. */
export function localDayKey(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The calendar day `offset` days after `day` (both `YYYY-MM-DD`, visitor's time zone). */
export function shiftDay(day: string, offset: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return localDayKey(new Date(year, month - 1, date + offset, 12).toISOString())
}

/** True for a real calendar day written as `YYYY-MM-DD`. */
export function isDayKey(value: string | null | undefined): value is string {
  return Boolean(value && /^20\d\d-\d\d-\d\d$/.test(value)) && shiftDay(value!, 0) === value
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

/** Where a club plays at home: the ground of most of its home matches (one may have been moved). */
export function homeVenueOf(matches: Match[], teamId: string): string | undefined {
  const counts = new Map<string, number>()
  for (const { homeTeam, venue } of matches) if (homeTeam.id === teamId && venue) counts.set(venue, (counts.get(venue) ?? 0) + 1)
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0]
}
