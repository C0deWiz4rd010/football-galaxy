import type { Match, Standing, Zone } from '@/services/types'

import { buildTable, type TableRow } from './buildTable'

function resultsOf(matches: Match[], statuses: ReadonlyArray<Match['status']>) {
  return matches.flatMap((match) =>
    statuses.includes(match.status) && match.homeScore !== undefined && match.awayScore !== undefined
      ? [{ homeId: match.homeTeam.id, awayId: match.awayTeam.id, homeScore: match.homeScore, awayScore: match.awayScore }]
      : [],
  )
}

/** The table that follows from the matches, or null when table and matches use different club ids. */
export function tableFromMatches(standings: Standing[], matches: Match[] | undefined, statuses: ReadonlyArray<Match['status']>): Map<string, TableRow> | null {
  if (!matches?.length || !standings.length) return null
  const ids = new Set(matches.flatMap((match) => [match.homeTeam.id, match.awayTeam.id]))
  if (!standings.every((row) => ids.has(row.team.id))) return null
  const rows = buildTable(
    standings[0]!.leagueId,
    // In table order, so clubs the rules cannot separate keep their places.
    standings.map((row) => row.team.id),
    resultsOf(matches, statuses),
    { deductions: new Map(standings.map((row) => [row.team.id, row.deduction ?? 0])) },
  )
  return new Map(rows.map((row) => [row.teamId, row]))
}

export function sameRecord(row: Standing, own: TableRow): boolean {
  return own.played === row.played && own.points === row.points && own.goalsFor === row.goalsFor && own.goalsAgainst === row.goalsAgainst
}

export interface LiveTable {
  standings: Standing[]
  /** Places gained (positive) or lost against the official table. */
  movement: Map<string, number>
  /** Clubs on the pitch right now. */
  playing: Set<string>
}

/** A result counts as "just finished" this long after kick-off; later the official table must have it. */
const SETTLE_MS = 36 * 3_600_000

/**
 * The table as it stands with the running matches. It is computed from the
 * results alone, so a match counts exactly once whether or not the feed has
 * already added it to the official table. Null when there is nothing live to
 * show or when the results do not explain the official table.
 */
export function buildLiveTable(standings: Standing[], matches: Match[] | undefined, now: number): LiveTable | null {
  const running = (matches ?? []).filter((match) => match.status === 'LIVE' && match.homeScore !== undefined)
  const playing = new Set(running.flatMap((match) => [match.homeTeam.id, match.awayTeam.id]))
  const unsettled = new Set(playing)
  for (const match of matches ?? []) {
    if (match.status === 'FINISHED' && now - Date.parse(match.utcDate) < SETTLE_MS) unsettled.add(match.homeTeam.id).add(match.awayTeam.id)
  }
  if (!unsettled.size) return null
  const computed = tableFromMatches(standings, matches, ['FINISHED', 'LIVE'])
  const settled = tableFromMatches(standings, matches?.filter((match) => match.status !== 'FINISHED' || now - Date.parse(match.utcDate) >= SETTLE_MS), ['FINISHED'])
  if (!computed || !settled) return null

  // The official row must be explained: either without the current match or
  // with it (its score may lag behind). Otherwise a result is missing somewhere.
  const explained = (row: Standing) =>
    sameRecord(row, settled.get(row.team.id)!) || sameRecord(row, computed.get(row.team.id)!) || (unsettled.has(row.team.id) && row.played === computed.get(row.team.id)!.played)
  if (!standings.every(explained)) return null
  if (!playing.size && standings.every((row) => sameRecord(row, computed.get(row.team.id)!))) return null

  const zoneAt = zonesByPlace(standings)
  const live = standings
    .map((row) => {
      const own = computed.get(row.team.id)!
      return { ...row, ...own, zone: zoneAt.places.get(own.position) ?? zoneAt.clubs.get(row.team.id) }
    })
    .sort((a, b) => a.position - b.position)
  const official = new Map(standings.map((row) => [row.team.id, row.position]))
  return { standings: live, movement: new Map(live.map((row) => [row.team.id, official.get(row.team.id)! - row.position])), playing }
}

/**
 * Zones belong to places, except a European place a club holds as cup winner
 * (it stands below clubs without one): that stays with the club.
 */
function zonesByPlace(standings: Standing[]): { places: Map<number, Zone>; clubs: Map<string, Zone> } {
  const places = new Map<number, Zone>()
  const clubs = new Map<string, Zone>()
  let gap = false
  for (const row of [...standings].sort((a, b) => a.position - b.position)) {
    if (!row.zone) gap = true
    else if (gap && row.zone !== 'playoff' && row.zone !== 'rel') clubs.set(row.team.id, row.zone)
    else places.set(row.position, row.zone)
  }
  return { places, clubs }
}
