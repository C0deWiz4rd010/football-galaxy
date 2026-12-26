import type { LeagueId } from '@/services/types'

/**
 * Player photos collected by scripts/update-player-photos.mjs, by ESPN player
 * id. Part of the build: the right person is already checked, and no page has
 * to try addresses that do not exist.
 */
export type PlayerPhotoIndex = Partial<Record<string, string>>

export interface PlayerPhotoInfo {
  /** Tried in this order. */
  urls: string[]
  /** Page with author and licence, for photos from Wikimedia Commons. */
  creditUrl?: string
}

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons'

const files = import.meta.glob<PlayerPhotoIndex>('../data/playerPhotos/*.json', { import: 'default' })

/** One file per league, loaded when the first of its players is shown. */
export const loadPlayerPhotos = async (leagueId: LeagueId): Promise<PlayerPhotoIndex> => (await files[`../data/playerPhotos/${leagueId}.json`]?.()) ?? {}

/** `playerId` is the app's id ("espn-253989"). The entry formats are described in the script. */
export function playerPhotoFrom(index: PlayerPhotoIndex | undefined, playerId: string): PlayerPhotoInfo | undefined {
  const athleteId = playerId.replace(/^espn-/, '')
  const entry = index?.[athleteId]
  if (!entry) return undefined
  if (entry === 'e') return { urls: [`https://a.espncdn.com/i/headshots/soccer/players/full/${athleteId}.png`] }
  if (entry.startsWith('s:')) return { urls: [`https://r2.thesportsdb.com/images/media/player/${entry.slice(2)}`] }
  const file = entry.split('/').at(-1)!
  return {
    // Commons does not enlarge: a file narrower than the thumbnail has only the original.
    urls: [`${COMMONS}/thumb/${entry}/250px-${file}`, `${COMMONS}/${entry}`],
    creditUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
  }
}
