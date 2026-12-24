import type { MessageKey } from '@/i18n/de'
import { getCompetition, isCupId } from '@/lib/competitions'
import { getLeague, isLeagueId } from '@/lib/leagues'
import type { LeagueId } from '@/services/types'

export interface RouteMeta {
  title: string
  subtitle: string
  /** For `<meta name="description">` and link previews. */
  description: string
  leagueId?: LeagueId
}

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string

/** Top-level sections by their first path segment. */
const SECTIONS: Record<string, { title: MessageKey; subtitle: MessageKey; description: MessageKey }> = {
  galaxy: { title: 'galaxyMap', subtitle: 'subtitleExplore', description: 'metaDescGalaxy' },
  '': { title: 'today', subtitle: 'subtitleToday', description: 'metaDescToday' },
  favorites: { title: 'favorites', subtitle: 'subtitleFavorites', description: 'metaDescDefault' },
  'world-cup-2026': { title: 'worldCup2026', subtitle: 'worldCupSubtitle', description: 'metaDescWorldCup' },
  players: { title: 'playersExplorer', subtitle: 'subtitlePlayers', description: 'metaDescPlayers' },
  teams: { title: 'teamsExplorer', subtitle: 'subtitleTeams', description: 'metaDescTeams' },
  compare: { title: 'comparePlayers', subtitle: 'subtitleCompare', description: 'metaDescCompare' },
  settings: { title: 'settings', subtitle: 'settingsSubtitle', description: 'metaDescDefault' },
}

/** Pages below a league: `/:league/team/:id`, `/:league/team/:id/coach`, `/:league/player/:id`, `/:league/match/:id`. */
const LEAGUE_PAGES = {
  team: { title: 'teamDetailTitle', description: 'metaDescTeam' },
  coach: { title: 'coachDetailTitle', description: 'metaDescTeam' },
  player: { title: 'playerDetailTitle', description: 'metaDescPlayer' },
  match: { title: 'matchCenter', description: 'metaDescMatch' },
} as const satisfies Record<string, { title: MessageKey; description: MessageKey }>

/** Header title, subtitle and document meta for a path — one table instead of an if-chain. */
export function routeMeta(pathname: string, t: Translate): RouteMeta {
  const [first = '', second, , fourth] = pathname.split('/').filter(Boolean)
  const section = SECTIONS[first]
  if (section) {
    return { title: t(section.title), subtitle: t(section.subtitle), description: t(section.description) }
  }

  if (isCupId(first)) {
    const { name } = getCompetition(first)
    const isMatch = second === 'match'
    return {
      title: isMatch ? t(LEAGUE_PAGES.match.title) : name,
      subtitle: `Football Galaxy / ${name}`,
      description: t(isMatch ? LEAGUE_PAGES.match.description : 'metaDescCup', { league: name }),
    }
  }

  const league = getLeague(isLeagueId(first) ? first : undefined)
  const subtitle = `Football Galaxy / ${league.name}`
  const page = second === 'team' ? (fourth === 'coach' ? LEAGUE_PAGES.coach : LEAGUE_PAGES.team) : second === 'player' ? LEAGUE_PAGES.player : second === 'match' ? LEAGUE_PAGES.match : undefined
  if (page) {
    return { title: t(page.title), subtitle, description: t(page.description, { league: league.name }), leagueId: league.id }
  }
  return { title: league.name, subtitle, description: t('metaDescLeague', { league: league.name }), leagueId: league.id }
}
