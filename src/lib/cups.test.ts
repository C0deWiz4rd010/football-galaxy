import { describe, expect, it } from 'vitest'

import { mapEvent } from '@/services/espn/mapMatch'
import { eventsResponseSchema } from '@/services/espn/schemas'
import type { CupStanding, Match } from '@/services/types'
import payload from '@/test/payloads/espn/cup.json'

import { cupRounds, cupZone, isCupTableBehind, knockoutRounds, withClubLeagues } from './cups'

const events = eventsResponseSchema.parse({ events: payload.knockout }).events!
const knockout = events.map((event) => mapEvent(event, 'champions-league')!)
const club = (id: string) => ({ id, name: id, shortName: id, crest: '' })
const leaguePhase = payload.leaguePhase.map(([utcDate, home, away], index): Match => ({
  id: `lp-${index}`, leagueId: 'champions-league', cup: { stage: 'league-phase' }, season: '2025-26', matchday: 0, utcDate: utcDate!, status: 'FINISHED',
  homeTeam: club(home!), awayTeam: club(away!), homeScore: 1, awayScore: 0, events: [],
}))
const pairing = ({ home, away }: { home: { shortName: string }; away: { shortName: string } }) => `${home.shortName}-${away.shortName}`

describe('rounds of a real season (Champions League 2025/26)', () => {
  it('finds the eight matchdays of the league phase and names the knockout rounds', () => {
    const rounds = cupRounds([...knockout, ...leaguePhase])
    expect(rounds.map(({ id, matches }) => [id, matches.length])).toEqual([
      ...Array.from({ length: 8 }, (_, index) => [`matchday-${index + 1}`, 18]),
      ['knockout-round-playoffs', 16], ['round-of-16', 16], ['quarterfinals', 8], ['semifinals', 4], ['final', 1],
    ])
  })

  it('joins both legs, adds them up and names the winner', () => {
    const [semi] = knockoutRounds(knockout).filter((round) => round.stage === 'semifinals')
    expect(semi!.ties.map((tie) => [pairing(tie), tie.aggregate, tie.winner, tie.legs.length])).toEqual([
      ['PSG-FCB', { home: 6, away: 5 }, 'home', 2],
      ['ATM-ARS', { home: 1, away: 2 }, 'away', 2],
    ])
  })

  it('decides the final on penalties without counting them as goals', () => {
    const final = knockoutRounds(knockout).at(-1)!.ties[0]!
    expect(final).toMatchObject({ aggregate: { home: 1, away: 1 }, shootout: { home: 4, away: 3 }, winner: 'home' })
  })

  it('puts every tie beside the one its winner goes on to', () => {
    const rounds = knockoutRounds(knockout)
    expect(rounds.map((round) => round.ties.length)).toEqual([8, 8, 4, 2, 1])
    for (const [index, round] of rounds.slice(0, -1).entries()) {
      const next = rounds[index + 1]!.ties
      const goesTo = round.ties.map((tie) => next.findIndex(({ home, away }) => [home.id, away.id].includes(tie[tie.winner!].id)))
      expect(goesTo).toEqual([...goesTo].sort((a, b) => a - b))
      expect(goesTo).not.toContain(-1)
    }
  })

  it('has no winner while the second leg is open', () => {
    const open = knockout.map((match) => (match.cup?.leg === 2 ? { ...match, status: 'SCHEDULED' as const, homeScore: undefined, awayScore: undefined, cup: { ...match.cup, aggregate: undefined } } : match))
    const tie = knockoutRounds(open).find((round) => round.stage === 'semifinals')!.ties.find((item) => item.home.shortName === 'PSG')!
    expect(tie.aggregate).toEqual({ home: 5, away: 4 })
    expect(tie.winner).toBeUndefined()
  })
})

it('reads the places of the league phase from the feed notes', () => {
  expect(['Qualifies for round of 16', 'Knockout phase playoffs - seeded', 'Knockout phase playoffs - unseeded', 'Eliminated', undefined].map(cupZone)).toEqual(['last16', 'seeded', 'unseeded', 'out', undefined])
})

it('notices results that are missing in the table', () => {
  const row = (id: string, played: number) => ({ club: club(id), played }) as CupStanding
  const match = leaguePhase[0]!
  const rows = (played: number) => [row(match.homeTeam.id, played), row(match.awayTeam.id, played)]
  expect(isCupTableBehind(rows(0), [match])).toBe(true)
  expect(isCupTableBehind(rows(1), [match])).toBe(false)
  expect(isCupTableBehind(rows(0), [{ ...match, status: 'LIVE' }])).toBe(false)
})

it('links only clubs of the five leagues', () => {
  const match = leaguePhase[0]!
  const [linked] = withClubLeagues([match], new Map([[match.homeTeam.id, 'la-liga' as const]]))
  expect(linked!.homeTeam.leagueId).toBe('la-liga')
  expect(linked!.awayTeam.leagueId).toBeUndefined()
})
