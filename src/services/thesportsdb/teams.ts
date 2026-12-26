/**
 * Club metadata (stadium, capacity, alternative badge) for ESPN teams, which
 * carry none of it, from TheSportsDB (public test key `123`), matched via its
 * `idESPN` field. The free answer holds only part of each league; every gap or
 * failure degrades to "no metadata" and the UI hides those fields. There is no
 * coach: ESPN lists people who left years ago, and no free source is current.
 */
import { z } from 'zod'

import { fetchLiveJson } from '@/services/net/liveClient'
import { createPromiseCache } from '@/services/net/promiseCache'
import type { League } from '@/services/types'

const SPORTSDB = 'https://www.thesportsdb.com/api/v1/json/123'

const str = z.string().nullish()

const sportsDbSchema = z.object({
  teams: z
    .array(
      z.object({
        idTeam: str,
        idESPN: str,
        strTeam: str,
        strTeamAlternate: str,
        strStadium: str,
        intStadiumCapacity: z.union([z.string(), z.number()]).nullish(),
        strBadge: str,
      }),
    )
    .nullish(),
})

export interface TeamMeta {
  theSportsDbId?: string
  stadium?: string
  capacity?: number
  badge?: string
}

/** Lookup by ESPN id first, normalized club name second. */
export interface TeamMetaIndex {
  byEspnId: Map<string, TeamMeta>
  byName: Map<string, TeamMeta>
}

/** Lower-cases and strips club suffixes so "Arsenal FC" matches "Arsenal". */
export function normalizeTeamName(name: string | undefined | null): string {
  return (name ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, 'and')
    .replace(/\b(afc|fc|cf|ac|ssc|as|sc|vfl|vfb|tsg|fsv|rcd|ogc|losc|1\.)\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

const clean = (value: string | null | undefined) => (value && value.trim() ? value.trim() : undefined)

function merge(target: Map<string, TeamMeta>, key: string, meta: TeamMeta) {
  if (!key) return
  const existing = target.get(key)
  target.set(key, { ...meta, ...Object.fromEntries(Object.entries(existing ?? {}).filter(([, value]) => value !== undefined)) })
}

/** One short try: the club page waits for this optional extra. */
async function loadSportsDb(league: League, index: TeamMetaIndex) {
  const raw = await fetchLiveJson<unknown>(`${SPORTSDB}/search_all_teams.php?l=${encodeURIComponent(league.theSportsDbLeagueName)}`, { maxRetries: 0, timeoutMs: 4_000 })
  for (const team of sportsDbSchema.safeParse(raw).data?.teams ?? []) {
    const meta: TeamMeta = {
      theSportsDbId: clean(team.idTeam),
      stadium: clean(team.strStadium),
      capacity: Number(team.intStadiumCapacity) || undefined,
      badge: clean(team.strBadge),
    }
    const espnId = clean(team.idESPN)
    if (espnId) merge(index.byEspnId, espnId, meta)
    for (const name of [team.strTeam, ...(team.strTeamAlternate?.split(',') ?? [])]) merge(index.byName, normalizeTeamName(name), meta)
  }
}

const metaCache = createPromiseCache<string, TeamMetaIndex>(30 * 60_000)

export const emptyTeamMetaIndex = (): TeamMetaIndex => ({ byEspnId: new Map(), byName: new Map() })

/** Club metadata changes rarely: one load per league every 30 minutes. */
export function getTeamMetaIndex(league: League): Promise<TeamMetaIndex> {
  return metaCache.get(league.id, () => loadTeamMetaIndex(league))
}

async function loadTeamMetaIndex(league: League): Promise<TeamMetaIndex> {
  const index = emptyTeamMetaIndex()
  await loadSportsDb(league, index).catch(() => undefined)
  return index
}

export function findTeamMeta(index: TeamMetaIndex, espnId: string | undefined, names: Array<string | undefined>): TeamMeta | undefined {
  const byId = espnId ? index.byEspnId.get(espnId) : undefined
  const byName = names.map((name) => index.byName.get(normalizeTeamName(name))).find(Boolean)
  if (!byId && !byName) return undefined
  return { ...byId, ...Object.fromEntries(Object.entries(byName ?? {}).filter(([, value]) => value !== undefined)) }
}
