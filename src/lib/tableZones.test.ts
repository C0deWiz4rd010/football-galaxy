import { describe, expect, it } from 'vitest'

import { makeLeagueSummary } from '@/test/fixtures'

import { tableZones, zoneFromNote, zoneOf, zonesIn } from './tableZones'

describe('table zones', () => {
  it('marks four Champions League places and three relegated clubs in the Premier League', () => {
    const zones = Array.from({ length: 20 }, (_, index) => zoneOf('premier-league', index + 1, 20))
    expect(zones.slice(0, 5)).toEqual(['ucl', 'ucl', 'ucl', 'ucl', undefined])
    expect(zones.slice(16)).toEqual([undefined, 'rel', 'rel', 'rel'])
  })

  it('knows the Bundesliga relegation play-off', () => {
    expect(zoneOf('bundesliga', 15, 18)).toBeUndefined()
    expect(zoneOf('bundesliga', 16, 18)).toBe('playoff')
    expect(zoneOf('bundesliga', 17, 18)).toBe('rel')
  })

  it('gives Ligue 1 three direct Champions League places plus a qualifier', () => {
    expect(zoneOf('ligue-1', 3, 18)).toBe('ucl')
    expect(zoneOf('ligue-1', 4, 18)).toBe('ucl-q')
    expect(zoneOf('ligue-1', 16, 18)).toBe('playoff')
    expect(zonesIn(tableZones(makeLeagueSummary('ligue-1', 18).standings))).toEqual(['ucl', 'ucl-q', 'playoff', 'rel'])
    expect(zonesIn(tableZones(makeLeagueSummary('serie-a').standings))).toEqual(['ucl', 'rel'])
  })

  it("reads ESPN's table notes", () => {
    const notes = ['Champions League', 'Champions League qualifying', 'Europa League', 'Conference League qualifying', 'Relegation playoff', 'Relegation', 'Relegated', undefined]
    expect(notes.map(zoneFromNote)).toEqual(['ucl', 'ucl-q', 'uel', 'uecl', 'playoff', 'rel', 'rel', undefined])
  })

  it('prefers the feed over the league rules, wherever a club stands', () => {
    // La Liga, December 2026: five Champions League places, a cup winner in 10th.
    const { standings } = makeLeagueSummary('la-liga')
    const zones = tableZones(standings.map((row) => ({ ...row, zone: row.position <= 5 ? 'ucl' : row.position === 10 ? 'uel' : undefined })))
    expect(zones.get(standings[4]!.team.id)).toBe('ucl')
    expect(zones.get(standings[9]!.team.id)).toBe('uel')
    expect(zones.has(standings[19]!.team.id)).toBe(false)
  })
})
