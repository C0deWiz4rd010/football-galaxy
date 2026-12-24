export type LeagueId = 'premier-league' | 'bundesliga' | 'la-liga' | 'serie-a' | 'ligue-1'
export type CupId = 'champions-league' | 'europa-league' | 'conference-league'
/** Where a match belongs: a league with its own table and clubs, or a European cup across leagues. */
export type CompetitionId = LeagueId | CupId

/** Table zones; European places can shift until the domestic cups are decided. */
export type Zone = 'ucl' | 'ucl-q' | 'uel' | 'uecl' | 'playoff' | 'rel'

export type ResultCode = 'W' | 'D' | 'L'

/** What every view needs to name a competition. */
export interface Competition {
  id: CompetitionId
  name: string
  abbreviation: string
  color: string
  logo: string
}

export interface Cup extends Competition {
  id: CupId
}

export interface League extends Competition {
  id: LeagueId
  country: string
  apiCode: string
  theSportsDbLeagueId: string
  theSportsDbLeagueName: string
  accentClass: string
}

export interface Season {
  id: string
  label: string
  startDate: string
  endDate: string
  currentMatchday?: number
}

export interface MatchEvent {
  id: string
  /** As printed by the feed, e.g. "45'+2'". */
  minute: string
  type: 'goal' | 'yellow' | 'red' | 'substitution' | 'other'
  /** The side the event counts for: an own goal belongs to the team that benefits. */
  side: 'home' | 'away'
  playerId?: string
  playerName: string
  goalKind?: 'own' | 'penalty'
}

export type CupStage = 'league-phase' | 'knockout-round-playoffs' | 'round-of-16' | 'quarterfinals' | 'semifinals' | 'final'

/** Home and away value of a match. */
export interface ScorePair {
  home: number
  away: number
}

/** What a match of a European cup has beyond a league match. */
export interface CupRound {
  /** Absent when the feed names a round this app does not know. */
  stage?: CupStage
  /** First or second leg of a tie; absent in the league phase and the final. */
  leg?: 1 | 2
  /** Goals of both legs, this match included; the feed adds them in the second leg. */
  aggregate?: ScorePair
}

export interface Match {
  id: string
  /** The league or the European cup. */
  leagueId: CompetitionId
  /** Set for matches of a European cup. */
  cup?: CupRound
  season: string
  matchday: number
  utcDate: string
  /** The league has not fixed the kick-off yet: `utcDate` is only a placeholder. */
  timeTbd?: boolean
  /** POSTPONED covers postponed, suspended and cancelled games (no score). */
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'POSTPONED'
  /** Clock of a running match as printed by the feed ("67'", "90'+2'"); "HT" at half-time. */
  minute?: string
  /** Set with POSTPONED when the feed names the reason. */
  calledOff?: 'postponed' | 'cancelled' | 'abandoned'
  homeTeam: Club
  awayTeam: Club
  homeScore?: number
  awayScore?: number
  /** Goals of the penalty shoot-out, which do not count in the score. */
  shootout?: ScorePair
  venue?: string
  events: MatchEvent[]
}

export type TimelineKind =
  | 'kickoff'
  | 'goal'
  | 'penalty-missed'
  | 'yellow'
  | 'red'
  | 'substitution'
  | 'halftime'
  | 'second-half'
  | 'extra-time'
  | 'shootout'
  | 'full-time'

export interface PersonRef {
  /** Player page id; absent when the feed names nobody we can link. */
  id?: string
  name: string
}

/** One entry of a match's course, in the order it happened. */
export interface TimelineEvent {
  id: string
  kind: TimelineKind
  /** As printed by the feed, e.g. "45'+2'"; empty at kick-off. */
  minute: string
  /** Absent for events of the match itself (kick-off, half-time). Own goals: the team that benefits. */
  side?: 'home' | 'away'
  /** Scorer, booked player, or the player coming on. */
  player?: PersonRef
  /** Goal: who assisted. Substitution: who went off. */
  related?: PersonRef
  goalKind?: 'own' | 'penalty'
}

export interface LineupPlayer {
  id: string
  name: string
  /** Family name, for the pitch. */
  shortName: string
  number?: string
  /** ESPN's position code ("CD-L", "AM"); "SUB" on the bench. */
  position?: string
  starter: boolean
  subbedIn: boolean
  subbedOut: boolean
}

export interface Lineup {
  /** E.g. "4-2-3-1". */
  formation?: string
  starters: LineupPlayer[]
  bench: LineupPlayer[]
}

export type MatchStatName =
  | 'possession'
  | 'shots'
  | 'shotsOnTarget'
  | 'passes'
  | 'accuratePasses'
  | 'corners'
  | 'fouls'
  | 'offsides'
  | 'saves'

/** Only what the feed reports for both sides. Possession is a percentage. */
export type MatchStats = Partial<Record<MatchStatName, { home: number; away: number }>>

/** An earlier match between the same clubs, any season and competition. */
export interface Meeting {
  id: string
  utcDate: string
  /** As named by the feed, e.g. "2025-26 German Bundesliga". */
  competition?: string
  homeTeam: Club
  awayTeam: Club
  homeScore: number
  awayScore: number
}

export interface MatchDetails {
  match: Match
  city?: string
  attendance?: number
  /** Empty before kick-off and when the feed has no events. */
  timeline: TimelineEvent[]
  /** Published about an hour before kick-off. */
  lineups: { home?: Lineup; away?: Lineup }
  /** Undefined before kick-off and when the feed has none. */
  stats?: MatchStats
  /** Latest first. */
  meetings: Meeting[]
  /** When the data left the provider (epoch ms). */
  fetchedAt: number
  servedStale: boolean
}

/**
 * Season totals as the feeds report them. ESPN has no minutes played, so there
 * is deliberately no minutes field: starts and sub appearances are the real
 * measure of playing time.
 */
export interface PlayerStats {
  appearances: number
  starts: number
  subAppearances: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  trend: number[]
}

export interface Player {
  id: string
  teamId: string
  leagueId: LeagueId
  name: string
  number: number
  position: 'GK' | 'DF' | 'MF' | 'FW'
  nationality: string
  flag: string
  /** Bio fields are optional: never invent them when the source omits them. */
  age?: number
  heightCm?: number
  weightKg?: number
  photo: string
  /**
   * Optional ordered list of additional photo URLs to attempt before falling
   * back to the synthetic avatar. Consumers feed this list to `AssetImage`
   * so a single broken upstream URL never breaks the UI.
   */
  photoSources?: string[]
  /** No free source provides market values or contracts; only set when known. */
  marketValueEurCents?: number
  contractUntil?: string
  /** When the season totals left the provider (epoch ms). */
  fetchedAt?: number
  stats: PlayerStats
}

/** One league match a player really took part in, from the side of the player's club. */
export interface PlayerMatch {
  matchId: string
  utcDate: string
  isHome: boolean
  opponent: Team
  goalsFor: number
  goalsAgainst: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  /** Outfield players only. */
  shots?: number
  shotsOnTarget?: number
  /** Goalkeepers only. */
  saves?: number
}

export interface PlayerLog {
  /** Latest first. */
  matches: PlayerMatch[]
  fetchedAt: number
  servedStale: boolean
}

/** A club's league season before the current one. */
export interface PreviousSeason {
  /** "2025/26" */
  label: string
  position: number
  played: number
  points: number
  /** Every result from the club's side, oldest first. */
  results: Array<{ goalsFor: number; goalsAgainst: number }>
}

export interface Squad {
  teamId: string
  fetchedAt?: number
  players: Player[]
}

/** A club as a match shows it. */
export interface Club {
  id: string
  espnId?: string
  theSportsDbId?: string
  /** The league whose pages the club has; absent for clubs outside the five leagues. */
  leagueId?: LeagueId
  name: string
  shortName: string
  crest: string
  /**
   * Optional ordered list of additional crest URLs to attempt before falling
   * back to the synthetic SVG shield. Consumers feed this list to
   * `AssetImage`, which walks the chain on each `onError`.
   */
  crestSources?: string[]
  manager?: string
  stadium?: string
  capacity?: number
  primaryColor?: string
  secondaryColor?: string
}

/** A club of one of the five leagues, with its own page. */
export interface Team extends Club {
  leagueId: LeagueId
}

/** League phase: straight to the round of 16, play-off seeds, other play-off places, out. */
export type CupZone = 'last16' | 'seeded' | 'unseeded' | 'out'

export interface CupStanding {
  position: number
  club: Club
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  zone?: CupZone
}

export interface CupTable {
  standings: CupStanding[]
  /** When the table left the provider (epoch ms). */
  fetchedAt: number
  servedStale: boolean
}

export interface FormResult {
  result: ResultCode
  opponent: string
  score: string
  date: string
  /** Set when the result comes from a match of the season list. */
  matchId?: string
}

export interface Standing {
  id: string
  leagueId: LeagueId
  position: number
  team: Team
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
  /** What this place currently leads to, as reported by the feed. */
  zone?: Zone
  /** Points taken away by the league (positive), already included in `points`. */
  deduction?: number
  /** Last five results, oldest first. Empty until season results are loaded. */
  form: FormResult[]
}

/**
 * Lightweight player reference used by league-wide leader lists, which carry
 * season totals but no profile details (position, nationality, …).
 */
export interface PlayerRef {
  id: string
  teamId: string
  leagueId: LeagueId
  name: string
  number?: number
  photo: string
  photoSources?: string[]
  flag?: string
  nationality?: string
  appearances: number
  goals: number
  assists: number
}

export interface Scorer {
  id: string
  player: PlayerRef
  team: Team
  goals: number
  assists: number
}

export interface Assist {
  id: string
  player: PlayerRef
  team: Team
  assists: number
  goals: number
}

export interface LeaguePlayer {
  player: PlayerRef
  team: Team
}

export interface LeagueSummary {
  league: League
  season: Season
  standings: Standing[]
  topScorers: Scorer[]
  topAssists: Assist[]
  /** Every player in the league's goal and assist leader lists (deduped). */
  playerPool: LeaguePlayer[]
  recentMatches: Match[]
  teams: Team[]
  /** When the table left the provider (ISO), not when the browser asked for it. */
  lastUpdated?: string
  /** Provider of the table, for display. */
  source?: string
  /** Parts of the summary whose feed failed — shown as an error, not as "no data". */
  unavailable?: LeagueSummaryPart[]
  /** The table is the proxy's stored copy: the provider could not be reached. */
  servedStale?: boolean
}

export type LeagueSummaryPart = 'fixtures' | 'leaders'

export interface FootballQueryParams {
  leagueId?: LeagueId
  teamId?: string
  playerId?: string
  season?: string
  matchday?: number
}
