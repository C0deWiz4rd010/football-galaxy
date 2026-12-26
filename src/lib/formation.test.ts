import { describe, expect, it } from 'vitest'

import type { Lineup } from '@/services/types'

import { formationRows } from './formation'

/** Codes as ESPN sent them for matches in December 2026, by formation place. */
const lineup = (formation: string, codes: string): Lineup => ({
  formation,
  starters: codes.split(' ').map((position, index) => ({ id: `${index}`, name: position, shortName: position, position, starter: true, subbedIn: false, subbedOut: false })),
  bench: [],
})
const rows = (formation: string, codes: string) => formationRows(lineup(formation, codes))?.map((row) => row.map((player) => player.position).join(' '))

describe('formationRows', () => {
  it.each([
    ['4-2-3-1', 'G RB LB LM CD-R CD-L AM-R RM F AM AM-L', ['G', 'LB CD-L CD-R RB', 'LM RM', 'AM-L AM AM-R', 'F']],
    ['3-1-4-2', 'G RM LM CD CD-R CD-L CM-R SW CF-R CF-L CM-L', ['G', 'CD-L CD CD-R', 'SW', 'LM CM-L CM-R RM', 'CF-L CF-R']],
    ['3-4-2-1', 'G RM LM CD-L CD CD-R CM-R CM-L F CF-R CF-L', ['G', 'CD-L CD CD-R', 'LM CM-L CM-R RM', 'CF-L CF-R', 'F']],
    ['3-4-3', 'G RM LM CD-L CD CD-R CM-R CM-L F CF-R CF-L', ['G', 'CD-L CD CD-R', 'LM CM-L CM-R RM', 'CF-L F CF-R']],
    ['4-3-3', 'G RB LB CM CD-R CD-L RM LM F RF LF', ['G', 'LB CD-L CD-R RB', 'LM CM RM', 'LF F RF']],
    ['3-5-2', 'G RM LM CD-L CD CD-R CM-R CM-L CF-L CF-R AM', ['G', 'CD-L CD CD-R', 'LM CM-L AM CM-R RM', 'CF-L CF-R']],
    ['4-4-2', 'G RB LB CM-R CD-R CD-L RM CM-L CF-L CF-R LM', ['G', 'LB CD-L CD-R RB', 'LM CM-L CM-R RM', 'CF-L CF-R']],
    ['5-3-2', 'G RB LB CD-L CD CD-R CM-R CM CF-L CF-R CM-L', ['G', 'LB CD-L CD CD-R RB', 'CM-L CM CM-R', 'CF-L CF-R']],
    ['4-5-1', 'G RB LB CM-R CD-R CD-L RM CM-L F AM LM', ['G', 'LB CD-L CD-R RB', 'LM CM-L AM CM-R RM', 'F']],
    ['4-1-4-1', 'G RB LB DM CD-R CD-L RM CM-R F CM-L LM', ['G', 'LB CD-L CD-R RB', 'DM', 'LM CM-L CM-R RM', 'F']],
    ['3-5-1-1', 'G RM LM CD-L CD CD-R CM-R CM-L F RCF AM', ['G', 'CD-L CD CD-R', 'LM CM-L AM CM-R RM', 'RCF', 'F']],
    ['4-2-2-2', 'G RB LB CM-R CD-R CD-L AM-R CM-L CF-L CF-R AM-L', ['G', 'LB CD-L CD-R RB', 'CM-L CM-R', 'AM-L AM-R', 'CF-L CF-R']],
  ])('places %s', (formation, codes, expected) => {
    expect(rows(formation, codes)).toEqual(expected)
  })

  it('gives up when formation and players do not fit', () => {
    expect(rows('4-4-2', 'G RB LB')).toBeUndefined()
    expect(rows('4-4', 'G RB LB CM CD-R CD-L RM LM F RF LF')).toBeUndefined()
    expect(rows('4-3-3', 'G RB LB CM CD-R CD-L RM LM F RF ??')).toBeUndefined()
  })
})
