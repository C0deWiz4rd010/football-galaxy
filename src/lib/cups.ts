import type { Club, CupStage, CupStanding, CupZone, LeagueId, Match, ScorePair } from '@/services/types'

import type { Matchweek } from './matchweeks'

/** ESPN's note in the league phase ("Knockout phase playoffs - seeded") as a zone. */
export function cupZone(note: string | undefined): CupZone | undefined {
  const text = note?.toLowerCase() ?? ''
  if (text.includes('round of 16')) return 'last16'
  if (text.includes('unseeded')) return 'unseeded'
  if (text.includes('seeded')) return 'seeded'
  if (text.includes('eliminated')) return 'out'
  return undefined
}

const KNOCKOUT_STAGES = ['knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals', 'final'] as const satisfies readonly CupStage[]
export type KnockoutStage = (typeof KNOCKOUT_STAGES)[number]

const byKickoff = (a: Match, b: Match) => a.utcDate.localeCompare(b.utcDate)
const spanOf = (matches: Match[]) => ({ start: matches[0]!.utcDate, end: matches.at(-1)!.utcDate })

/**
 * The league phase by matchday. The feed has no numbers, but every club plays
 * once per matchday: a match belongs to the matchday after the last one of
 * either club.
 */
function leaguePhaseRounds(matches: Match[]): Matchweek[] {
  const playedBy = new Map<string, number>()
  const rounds = new Map<number, Match[]>()
  for (const match of matches) {
    const clubs = [match.homeTeam.id, match.awayTeam.id]
    const matchday = Math.max(...clubs.map((id) => playedBy.get(id) ?? 0)) + 1
    clubs.forEach((id) => playedBy.set(id, matchday))
    rounds.set(matchday, [...(rounds.get(matchday) ?? []), match])
  }
  return [...rounds.entries()].sort(([a], [b]) => a - b).map(([matchday, round]) => ({ id: `matchday-${matchday}`, matchday, ...spanOf(round), matches: round }))
}

/** All rounds of a cup in the order they are played. */
export function cupRounds(matches: Match[]): Matchweek[] {
  const sorted = [...matches].sort(byKickoff)
  const inStage = (stage: CupStage) => sorted.filter((match) => match.cup?.stage === stage)
  return [
    ...leaguePhaseRounds(inStage('league-phase')),
    ...KNOCKOUT_STAGES.flatMap((stage) => {
      const round = inStage(stage)
      return round.length ? [{ id: stage, stage, ...spanOf(round), matches: round }] : []
    }),
  ]
}

/** Two clubs playing for a place in the next round. */
export interface CupTie {
  id: string
  /** Home and away of the first leg; every score of the tie is written this way round. */
  home: Club
  away: Club
  legs: Match[]
  /** Goals of the legs so far; absent before the first kick-off. */
  aggregate?: ScorePair
  shootout?: ScorePair
  winner?: 'home' | 'away'
}

export interface KnockoutRound {
  stage: KnockoutStage
  ties: CupTie[]
}

const pairKey = (match: Match) => [match.homeTeam.id, match.awayTeam.id].sort().join('-')

function tieOf(legs: Match[], stage: KnockoutStage): CupTie {
  const first = legs[0]!
  const { homeTeam: home, awayTeam: away } = first
  /** A leg's values with the tie's home club first. */
  const turned = (match: Match, pair: ScorePair): ScorePair => (match.homeTeam.id === home.id ? pair : { home: pair.away, away: pair.home })
  const scored = legs.filter((leg) => leg.homeScore !== undefined && leg.awayScore !== undefined)
  const goals = scored.map((leg) => turned(leg, { home: leg.homeScore!, away: leg.awayScore! }))
  // The second leg carries the total even when the list misses the first one.
  const total = legs.find((leg) => leg.cup?.aggregate)
  const aggregate = total
    ? turned(total, total.cup!.aggregate!)
    : goals.length
      ? goals.reduce((sum, pair) => ({ home: sum.home + pair.home, away: sum.away + pair.away }))
      : undefined
  const decider = legs.find((leg) => leg.shootout)
  const shootout = decider && turned(decider, decider.shootout!)
  const last = legs.at(-1)!
  const isOver = last.status === 'FINISHED' && (stage === 'final' || last.cup?.leg === 2)
  const lead = isOver && aggregate ? aggregate.home - aggregate.away || (shootout ? shootout.home - shootout.away : 0) : 0
  return { id: first.id, home, away, legs, aggregate, shootout, ...(lead ? { winner: lead > 0 ? ('home' as const) : ('away' as const) } : {}) }
}

/**
 * The knockout rounds known so far. Ties are ordered from the last round back,
 * so that each one stands beside the tie its winner goes on to.
 */
export function knockoutRounds(matches: Match[]): KnockoutRound[] {
  const sorted = [...matches].sort(byKickoff)
  const rounds: KnockoutRound[] = KNOCKOUT_STAGES.flatMap((stage) => {
    const pairs = new Map<string, Match[]>()
    for (const match of sorted) if (match.cup?.stage === stage) pairs.set(pairKey(match), [...(pairs.get(pairKey(match)) ?? []), match])
    return pairs.size ? [{ stage, ties: [...pairs.values()].map((legs) => tieOf(legs, stage)) }] : []
  })
  for (let index = rounds.length - 2; index >= 0; index -= 1) {
    const next = rounds[index + 1]!.ties.flatMap((tie) => [tie.home.id, tie.away.id])
    const placeOf = ({ home, away }: CupTie) => {
      const place = next.findIndex((id) => id === home.id || id === away.id)
      return place < 0 ? next.length : place
    }
    rounds[index]!.ties.sort((a, b) => placeOf(a) - placeOf(b))
  }
  return rounds
}

/** Results the table does not contain yet: it was loaded before the final whistle. */
export function isCupTableBehind(standings: CupStanding[], matches: Match[]): boolean {
  const played = new Map<string, number>()
  for (const match of matches) {
    if (match.cup?.stage !== 'league-phase' || match.status !== 'FINISHED') continue
    for (const id of [match.homeTeam.id, match.awayTeam.id]) played.set(id, (played.get(id) ?? 0) + 1)
  }
  return standings.some((row) => (played.get(row.club.id) ?? 0) > row.played)
}

/** Clubs of the five leagues get their league, and with it links to their pages. */
export function withClubLeagues<T extends Match | CupStanding>(items: T[], leagueOf: ReadonlyMap<string, LeagueId>): T[] {
  if (!leagueOf.size) return items
  const linked = (club: Club): Club => (leagueOf.has(club.id) ? { ...club, leagueId: leagueOf.get(club.id) } : club)
  return items.map((item) => ('club' in item ? { ...item, club: linked(item.club) } : { ...item, homeTeam: linked(item.homeTeam), awayTeam: linked(item.awayTeam) }))
}
