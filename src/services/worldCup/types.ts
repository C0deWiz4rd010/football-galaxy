import type { MatchDetails } from '../types'

export type WorldCupDataProvider = 'espn'

export type WorldCupMatchStatus = 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'POSTPONED'

export interface DataQualityMeta {
  provider: WorldCupDataProvider
  fetchedAt: string
  lastUpdated: string
  isLive: boolean
}

export interface WorldCupTeam {
  id: string
  name: string
  code: string
  country: string
  flagUrl?: string
  group?: string
  placeholder?: boolean
}

export interface WorldCupSquadPlayer {
  id: string
  name: string
  age?: number
  number?: number
  position?: string
  photoUrl?: string
}

export interface WorldCupSquad {
  teamId: string
  players: WorldCupSquadPlayer[]
  quality: DataQualityMeta
}

export interface WorldCupScore {
  home?: number
  away?: number
}

export type WorldCupMatchWinner = 'home' | 'away' | 'draw'
/** How a finished match was settled: after 90 minutes, extra time or a shoot-out. */
export type WorldCupDecidedBy = 'regular' | 'extra-time' | 'penalties'

export type WorldCupStage = 'group' | 'round-of-32' | 'round-of-16' | 'quarter-final' | 'semi-final' | 'third-place' | 'final' | 'unknown'

export interface WorldCupFixture {
  id: string
  group?: string
  /** Display labels are localized in the UI (features/world-cup/labels). */
  stage: WorldCupStage
  utcDate: string
  status: WorldCupMatchStatus
  elapsed?: number
  referee?: string
  venue?: string
  homeTeam: WorldCupTeam
  awayTeam: WorldCupTeam
  /** Goals after regular time plus extra time — never includes the shoot-out. */
  homeScore?: number
  awayScore?: number
  winner?: WorldCupMatchWinner
  decidedBy?: WorldCupDecidedBy
  penalties?: WorldCupScore
  scoreBreakdown?: {
    halftime?: WorldCupScore
    /** Score after 90 minutes. */
    regular?: WorldCupScore
    /** Goals scored during extra time only. */
    extratime?: WorldCupScore
    penalty?: WorldCupScore
  }
  /** Course, line-ups and statistics: only on the page of the match. */
  details?: Pick<MatchDetails, 'timeline' | 'lineups' | 'stats'>
  quality: DataQualityMeta
}

export interface WorldCupGroupStanding {
  id: string
  group: string
  rank: number
  team: WorldCupTeam
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  form: Array<'W' | 'D' | 'L'>
  /**
   * While the group stage runs third place is only a 'best-third-watch'; once
   * the round of 32 is drawn it is either 'best-third' or 'eliminated'.
   */
  qualificationHint: 'top-two' | 'best-third' | 'best-third-watch' | 'pending' | 'eliminated'
  quality: DataQualityMeta
}

export interface WorldCupBracketMatch {
  id: string
  utcDate?: string
  homeTeam?: WorldCupTeam
  awayTeam?: WorldCupTeam
  homeScore?: number
  awayScore?: number
  winner?: WorldCupMatchWinner
  decidedBy?: WorldCupDecidedBy
  penalties?: WorldCupScore
  placeholder: boolean
}

export interface WorldCupBracketRound {
  id: string
  stage: WorldCupStage
  matches: WorldCupBracketMatch[]
}

export interface WorldCupDashboard {
  tournament: {
    id: 'world-cup-2026'
    name: string
    season: string
    startsAt: string
    endsAt: string
    hostCountries: string[]
    hostCities: string[]
    teamCount: number
    groupCount: number
    matchCount: number
  }
  quality: DataQualityMeta
  liveMatches: WorldCupFixture[]
  upcomingMatches: WorldCupFixture[]
  recentMatches: WorldCupFixture[]
  groups: WorldCupGroupStanding[]
  teams: WorldCupTeam[]
  bracket: WorldCupBracketRound[]
}

export interface WorldCupProvider {
  getDashboard(): Promise<WorldCupDashboard>
  getFixtures(): Promise<WorldCupFixture[]>
  getGroups(): Promise<WorldCupGroupStanding[]>
  getTeams(): Promise<WorldCupTeam[]>
  getTeam(teamId: string): Promise<{ team: WorldCupTeam; squad: WorldCupSquad; fixtures: WorldCupFixture[] }>
  getFixture(matchId: string): Promise<WorldCupFixture>
  getBracket(): Promise<WorldCupBracketRound[]>
}

export type WorldCupQueryName =
  | 'getDashboard'
  | 'getFixtures'
  | 'getGroups'
  | 'getTeams'
  | 'getTeam'
  | 'getFixture'
  | 'getBracket'

export interface WorldCupQueryParams {
  teamId?: string
  matchId?: string
}

export interface WorldCupFilterState {
  search: string
  status: 'all' | 'live' | 'scheduled' | 'finished'
  group: string
  stage: 'all' | WorldCupStage
  teamId: string
}
