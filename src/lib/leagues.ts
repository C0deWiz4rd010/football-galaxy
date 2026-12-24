import bundesligaLogo from '@/assets/leagues/bundesliga.webp'
import laLigaLogo from '@/assets/leagues/la-liga.webp'
import ligue1Logo from '@/assets/leagues/ligue-1.webp'
import premierLeagueLogo from '@/assets/leagues/premier-league.webp'
import serieALogo from '@/assets/leagues/serie-a.webp'
import type { MessageKey } from '@/i18n/de'
import type { League, LeagueId } from '@/services/types'

/** Country names in the UI language (`League.country` stays English for search and APIs). */
export const leagueCountryKey: Record<LeagueId, MessageKey> = {
  'premier-league': 'countryEngland',
  'la-liga': 'countrySpain',
  bundesliga: 'countryGermany',
  'serie-a': 'countryItaly',
  'ligue-1': 'countryFrance',
}

export const leagues: League[] = [
  {
    id: 'premier-league',
    name: 'Premier League',
    country: 'England',
    apiCode: 'PL',
    abbreviation: 'PL',
    theSportsDbLeagueId: '4328',
    theSportsDbLeagueName: 'English Premier League',
    color: '#3d195b',
    accentClass: 'text-pl',
    logo: premierLeagueLogo,
  },
  {
    id: 'la-liga',
    name: 'La Liga',
    country: 'Spain',
    apiCode: 'PD',
    abbreviation: 'LL',
    theSportsDbLeagueId: '4335',
    theSportsDbLeagueName: 'Spanish La Liga',
    color: '#003f8f',
    accentClass: 'text-ll',
    logo: laLigaLogo,
  },
  {
    id: 'bundesliga',
    name: 'Bundesliga',
    country: 'Germany',
    apiCode: 'BL1',
    abbreviation: 'BL',
    theSportsDbLeagueId: '4331',
    theSportsDbLeagueName: 'German Bundesliga',
    color: '#d3010c',
    accentClass: 'text-bl',
    logo: bundesligaLogo,
  },
  {
    id: 'serie-a',
    name: 'Serie A',
    country: 'Italy',
    apiCode: 'SA',
    abbreviation: 'SA',
    theSportsDbLeagueId: '4332',
    theSportsDbLeagueName: 'Italian Serie A',
    color: '#009246',
    accentClass: 'text-sa',
    logo: serieALogo,
  },
  {
    id: 'ligue-1',
    name: 'Ligue 1',
    country: 'France',
    apiCode: 'FL1',
    abbreviation: 'L1',
    theSportsDbLeagueId: '4334',
    theSportsDbLeagueName: 'French Ligue 1',
    color: '#091c3e',
    accentClass: 'text-l1',
    logo: ligue1Logo,
  },
]

export const defaultLeagueId: LeagueId = 'premier-league'

/** Takes no cup id on purpose: `getCompetition` names those. */
export function getLeague(leagueId: LeagueId | undefined) {
  return leagues.find((league) => league.id === leagueId) ?? leagues[0]!
}

export function isLeagueId(value: string | undefined): value is LeagueId {
  return leagues.some((league) => league.id === value)
}
