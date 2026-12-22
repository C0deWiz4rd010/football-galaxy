/**
 * ESPN labels some German clubs with English exonyms ("FC Cologne") and
 * abbreviations nobody uses here ("MUN"). The clubs' own names apply in both
 * UI languages, as on bundesliga.com.
 */
interface ClubName {
  name: string
  short: string
  abbreviation: string
}

const CLUBS_BY_ESPN_ID: Record<string, ClubName> = {
  '122': { name: '1. FC Köln', short: 'Köln', abbreviation: 'KOE' },
  '124': { name: 'Borussia Dortmund', short: 'Dortmund', abbreviation: 'BVB' },
  '127': { name: 'Hamburger SV', short: 'HSV', abbreviation: 'HSV' },
  '132': { name: 'FC Bayern München', short: 'Bayern', abbreviation: 'FCB' },
  '2950': { name: '1. FSV Mainz 05', short: 'Mainz', abbreviation: 'M05' },
}

export const clubNameOverride = (espnId: string | undefined): ClubName | undefined => (espnId ? CLUBS_BY_ESPN_ID[espnId] : undefined)
