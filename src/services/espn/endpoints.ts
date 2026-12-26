/**
 * ESPN endpoints. Kept free of imports so vite.config.ts can use it too: the
 * build writes the league core URLs into index.html, which starts those
 * requests while the JavaScript is still loading (see `preloadPageData`).
 */
/**
 * Not `site.api.espn.com`: it serves the same data but does not allow browsers
 * on other sites to read it (no CORS header). This host does, except for the
 * club list `/teams`, so clubs come from the table.
 */
export const SITE = 'https://site.web.api.espn.com/apis/site/v2/sports/soccer'
export const WEB = 'https://site.web.api.espn.com/apis/v2/sports/soccer'
export const COMMON = 'https://site.web.api.espn.com/apis/common/v3/sports/soccer'

export const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues'

export const espnSlugByLeague = {
  'premier-league': 'eng.1',
  bundesliga: 'ger.1',
  'la-liga': 'esp.1',
  'serie-a': 'ita.1',
  'ligue-1': 'fra.1',
} as const

export const espnSlugByCompetition = {
  ...espnSlugByLeague,
  'champions-league': 'uefa.champions',
  'europa-league': 'uefa.europa',
  'conference-league': 'uefa.europa.conf',
} as const

/** The calls behind a league dashboard, in the order the loader awaits them. */
export function leagueCoreUrls(slug: string) {
  return {
    standings: `${WEB}/${slug}/standings`,
    scoreboard: `${SITE}/${slug}/scoreboard`,
    statistics: `${SITE}/${slug}/statistics`,
  }
}

/** Matches of one ESPN day (`YYYYMMDD`) or one month (`YYYYMM`). ESPN rejects date ranges. */
export const dayScoreboardUrl = (slug: string, date: string) => `${SITE}/${slug}/scoreboard?dates=${date}`
export const monthScoreboardUrl = (slug: string, month: string) => `${SITE}/${slug}/scoreboard?dates=${month}&limit=500`

/** `season` is the starting year; without it the current table. */
export const standingsUrl = (slug: string, season?: number) => `${WEB}/${slug}/standings${season ? `?season=${season}` : ''}`

/** A club's matches in one competition: results, or with `fixtures` those to come. */
export const clubScheduleUrl = (slug: string, clubId: string, fixtures = false) => `${SITE}/${slug}/teams/${clubId}/schedule${fixtures ? '?fixture=true' : ''}`

/** A club's league matches of one season by its starting year. */
export const seasonScheduleUrl = (slug: string, clubId: string, season: number) => `${SITE}/${slug}/teams/${clubId}/schedule?season=${season}`

/** A player's matches of the current season, those on the bench included. */
export const gamelogUrl = (slug: string, athleteId: string) => `${COMMON}/${slug}/athletes/${athleteId}/gamelog`

/** One player in the line-up of one match. */
export const lineupEntryUrl = (slug: string, matchId: string, teamId: string, athleteId: string) =>
  `${CORE}/${slug}/events/${matchId}/competitions/${matchId}/competitors/${teamId}/roster/${athleteId}`

/** One match with line-ups, statistics and events. */
export const matchSummaryUrl = (slug: string, matchId: string) => `${SITE}/${slug}/summary?event=${matchId}`

// The next two functions are also written into index.html with toString(), so
// they must not use anything from outside their own body.

/**
 * ESPN days (`YYYYMMDD`) that can hold kick-offs of a local calendar day: one
 * in Europe, two where the local day spans two European match days.
 */
export function espnDays(day: string): string[] {
  const hour = 3_600_000
  // Kick-offs in the leagues and European cups lie between these UTC hours all year round.
  const firstKickoff = 10 * hour
  const lastKickoff = 21.5 * hour
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const start = new Date(year, month - 1, date).getTime()
  const end = new Date(year, month - 1, date + 1).getTime()
  return [-1, 0, 1]
    .map((offset) => Date.UTC(year, month - 1, date + offset))
    .filter((utcDay) => utcDay + firstKickoff < end && utcDay + lastKickoff >= start)
    .map((utcDay) => new Date(utcDay).toISOString().slice(0, 10).replace(/-/g, ''))
}

/** The day the start page shows: `?date=YYYY-MM-DD`, or the visitor's today when absent or invalid. */
export function requestedDay(search: string, now: number): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const keyOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const wanted = new URLSearchParams(search).get('date') ?? ''
  if (/^20\d\d-\d\d-\d\d$/.test(wanted)) {
    const [year, month, date] = wanted.split('-').map(Number) as [number, number, number]
    // 31 February would roll over into March.
    if (keyOf(new Date(year, month - 1, date, 12)) === wanted) return wanted
  }
  return keyOf(new Date(now))
}
