import { isLeagueId } from '@/lib/leagues'
import type { LeagueId } from '@/services/types'

/** Something opened from the search. For leagues, `id` equals `leagueId`. */
export interface RecentPick {
  kind: 'team' | 'player' | 'league'
  id: string
  leagueId: LeagueId
  name: string
  image?: string
}

const STORAGE_KEY = 'fg-recent-searches'
const MAX_PICKS = 6

function isPick(value: unknown): value is RecentPick {
  if (typeof value !== 'object' || value === null) return false
  const { kind, id, leagueId, name, image } = value as Record<string, unknown>
  return (
    (kind === 'team' || kind === 'player' || kind === 'league') &&
    typeof id === 'string' &&
    typeof name === 'string' &&
    typeof leagueId === 'string' &&
    isLeagueId(leagueId) &&
    (image === undefined || typeof image === 'string')
  )
}

const isSame = (a: RecentPick, b: RecentPick) => a.kind === b.kind && a.id === b.id

/** Newest first. */
export function readRecentPicks(): RecentPick[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(stored)) return []
    const picks = stored.filter(isPick)
    return picks.filter((pick, index) => picks.findIndex((other) => isSame(other, pick)) === index).slice(0, MAX_PICKS)
  } catch {
    return []
  }
}

/** Puts `pick` first in `picks` and stores the list; returns the new list. */
export function addRecentPick(picks: RecentPick[], pick: RecentPick): RecentPick[] {
  const next = [pick, ...picks.filter((other) => !isSame(other, pick))].slice(0, MAX_PICKS)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the list lasts for this session only.
  }
  return next
}

export function clearRecentPicks(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: nothing was stored.
  }
}
