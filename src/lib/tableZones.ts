import type { LeagueId, Standing, Zone } from '@/services/types'

export type { Zone }

/** Best place first: the order of the legend. */
const ZONE_ORDER: Zone[] = ['ucl', 'ucl-q', 'uel', 'uecl', 'playoff', 'rel']

/** ESPN's table note ("Conference League qualifying", "Relegated", …) as a zone. */
export function zoneFromNote(description: string | undefined): Zone | undefined {
  const note = description?.toLowerCase() ?? ''
  if (note.includes('champions league')) return note.includes('qualif') ? 'ucl-q' : 'ucl'
  if (note.includes('europa league')) return 'uel'
  if (note.includes('conference league')) return 'uecl'
  if (note.includes('relegation playoff') || note.includes('relegation play-off')) return 'playoff'
  if (note.includes('relegat')) return 'rel'
  return undefined
}

interface ZoneRules {
  ucl: number
  uclQualifier: boolean
  relegationPlayoff: boolean
  relegated: number
}

/**
 * Fallback for sources without notes: only the zones that follow from the
 * league rules alone. Europa and Conference League places depend on the cup
 * winners and the extra UEFA spots, so they are left out here.
 */
const RULES: Record<LeagueId, ZoneRules> = {
  'premier-league': { ucl: 4, uclQualifier: false, relegationPlayoff: false, relegated: 3 },
  'la-liga': { ucl: 4, uclQualifier: false, relegationPlayoff: false, relegated: 3 },
  'serie-a': { ucl: 4, uclQualifier: false, relegationPlayoff: false, relegated: 3 },
  bundesliga: { ucl: 4, uclQualifier: false, relegationPlayoff: true, relegated: 2 },
  'ligue-1': { ucl: 3, uclQualifier: true, relegationPlayoff: true, relegated: 2 },
}

export function zoneOf(leagueId: LeagueId, position: number, total: number): Zone | undefined {
  const rules = RULES[leagueId]
  if (position <= rules.ucl) return 'ucl'
  if (rules.uclQualifier && position === rules.ucl + 1) return 'ucl-q'
  if (position > total - rules.relegated) return 'rel'
  if (rules.relegationPlayoff && position === total - rules.relegated) return 'playoff'
  return undefined
}

/** Zone per club id: from the feed when it reports any, else from the league rules. */
export function tableZones(standings: Standing[]): Map<string, Zone> {
  const fromFeed = standings.some((row) => row.zone)
  const zones = new Map<string, Zone>()
  for (const row of standings) {
    const zone = fromFeed ? row.zone : zoneOf(row.leagueId, row.position, standings.length)
    if (zone) zones.set(row.team.id, zone)
  }
  return zones
}

/** Zones that occur in a table, for its legend. */
export function zonesIn(zones: Map<string, Zone>): Zone[] {
  const present = new Set(zones.values())
  return ZONE_ORDER.filter((zone) => present.has(zone))
}
