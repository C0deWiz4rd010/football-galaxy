import type { Match } from '@/services/types'

import { isFinished } from './tableScopes'

export interface ClubResult {
  goalsFor: number
  goalsAgainst: number
}

export interface ClubRecord extends ClubResult {
  played: number
  won: number
  drawn: number
  lost: number
  points: number
}

export function recordOf(results: ClubResult[]): ClubRecord {
  const record: ClubRecord = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }
  for (const { goalsFor, goalsAgainst } of results) {
    record.played += 1
    record.goalsFor += goalsFor
    record.goalsAgainst += goalsAgainst
    if (goalsFor > goalsAgainst) record.won += 1
    else if (goalsFor === goalsAgainst) record.drawn += 1
    else record.lost += 1
  }
  record.points = record.won * 3 + record.drawn
  return record
}

/** A club's finished matches from its own side, oldest first; `venue` keeps only home or away. */
export function clubResults(matches: Match[], teamId: string, venue?: 'home' | 'away'): ClubResult[] {
  return matches
    .filter(isFinished)
    .filter((match) => (venue !== 'away' && match.homeTeam.id === teamId) || (venue !== 'home' && match.awayTeam.id === teamId))
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate))
    .map((match) => (match.homeTeam.id === teamId ? { goalsFor: match.homeScore, goalsAgainst: match.awayScore } : { goalsFor: match.awayScore, goalsAgainst: match.homeScore }))
}
