import { describe, expect, it } from 'vitest'

import { leagues } from '@/lib/leagues'

import { loadPlayerPhotos, playerPhotoFrom } from './playerPhotos'

describe('playerPhotoFrom', () => {
  const index = { '1': 'e', '2': 'a/ab/Jane_Doe_2026.jpg', '4': 's:cutout/x1.png' }

  it('builds the address for every source', () => {
    expect(playerPhotoFrom(index, 'espn-1')).toEqual({ urls: ['https://a.espncdn.com/i/headshots/soccer/players/full/1.png'] })
    expect(playerPhotoFrom(index, 'espn-2')).toEqual({
      urls: [
        'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Jane_Doe_2026.jpg/250px-Jane_Doe_2026.jpg',
        // Commons does not enlarge, so a small file has only the original.
        'https://upload.wikimedia.org/wikipedia/commons/a/ab/Jane_Doe_2026.jpg',
      ],
      creditUrl: 'https://commons.wikimedia.org/wiki/File:Jane_Doe_2026.jpg',
    })
    expect(playerPhotoFrom(index, 'espn-4')).toEqual({ urls: ['https://r2.thesportsdb.com/images/media/player/cutout/x1.png'] })
  })

  it('has no address for an unknown player or without the list', () => {
    expect(playerPhotoFrom(index, 'espn-9')).toBeUndefined()
    expect(playerPhotoFrom(undefined, 'espn-1')).toBeUndefined()
  })
})

it.each(leagues.map(({ id }) => id))('has a usable photo list for %s', async (leagueId) => {
  const entries = Object.entries(await loadPlayerPhotos(leagueId))
  expect(entries.length).toBeGreaterThan(100)
  const broken = entries.filter(([id, entry]) => !/^\d+$/.test(id) || !/^(e|s:(cutout|thumb)\/[\w-]+\.(png|jpe?g)|[0-9a-f]\/[0-9a-f]{2}\/\S+\.(jpe?g|png))$/i.test(entry ?? ''))
  expect(broken).toEqual([])
})
