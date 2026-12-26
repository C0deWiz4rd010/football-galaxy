import { describe, expect, it } from 'vitest'

import { pairClubs } from './clubMatching'

const clubs = (...names: string[]) => names.map((name) => ({ names: [name] }))
const paired = (left: string[], right: string[]) =>
  Object.fromEntries(pairClubs(clubs(...left), clubs(...right)).pairs.map((pair) => [pair.left.names[0], pair.right.names[0]]))

describe('pairClubs', () => {
  it('keeps clubs from the same city apart', () => {
    expect(paired(['Espanyol', 'Barcelona'], ['RCD Espanyol de Barcelona', 'FC Barcelona'])).toEqual({
      Barcelona: 'FC Barcelona',
      Espanyol: 'RCD Espanyol de Barcelona',
    })
    expect(paired(['Paris Saint-Germain', 'Paris FC'], ['Paris FC', 'Paris Saint-Germain FC'])).toEqual({
      'Paris FC': 'Paris FC',
      'Paris Saint-Germain': 'Paris Saint-Germain FC',
    })
  })

  it('matches spelling variants and reports leftovers', () => {
    expect(paired(['FC Cologne', 'Bayern Munich'], ['FC Bayern München', '1. FC Köln'])).toEqual({ 'FC Cologne': '1. FC Köln', 'Bayern Munich': 'FC Bayern München' })
    expect(pairClubs(clubs('Arsenal'), clubs('Chelsea FC')).unmatchedLeft).toHaveLength(1)
  })
})
