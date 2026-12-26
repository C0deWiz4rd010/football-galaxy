import championsLeagueLogo from '@/assets/leagues/champions-league.webp'
import conferenceLeagueLogo from '@/assets/leagues/conference-league.webp'
import europaLeagueLogo from '@/assets/leagues/europa-league.webp'
import { getLeague, isLeagueId, leagues } from '@/lib/leagues'
import type { Competition, CompetitionId, Cup, CupId } from '@/services/types'

/** The European cups; national cups are not part of the app. */
export const cups: Cup[] = [
  { id: 'champions-league', name: 'Champions League', abbreviation: 'CL', color: '#1b2a8a', logo: championsLeagueLogo },
  { id: 'europa-league', name: 'Europa League', abbreviation: 'EL', color: '#d9620b', logo: europaLeagueLogo },
  { id: 'conference-league', name: 'Conference League', abbreviation: 'ECL', color: '#0b8a3e', logo: conferenceLeagueLogo },
]

/** Cups first: they are played on days on which the leagues mostly rest. */
export const competitions: Competition[] = [...cups, ...leagues]

export function isCupId(value: string | undefined): value is CupId {
  return cups.some((cup) => cup.id === value)
}

export function isCompetitionId(value: string | undefined): value is CompetitionId {
  return isLeagueId(value) || isCupId(value)
}

export function getCompetition(id: CompetitionId): Competition {
  return cups.find((cup) => cup.id === id) ?? getLeague(isLeagueId(id) ? id : undefined)
}
