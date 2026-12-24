import { createContext, type ReactNode, useContext, useEffect, useMemo, useReducer } from 'react'

import { isCompetitionId } from '@/lib/competitions'
import { isLeagueId } from '@/lib/leagues'
import type { CompetitionId, LeagueId, Match } from '@/services/types'

/**
 * A favorite stores a small display snapshot (name, image, league) so the
 * sidebar can render it instantly on every route without loading league data.
 */
export interface FavoriteEntry<Competition extends CompetitionId = LeagueId> {
  id: string
  leagueId: Competition
  name: string
  image?: string
  /** Last known kick-off of a followed match (ISO), see `syncMatch`. */
  utcDate?: string
}

/** Matches can also belong to a European cup. */
export type FollowedMatch = FavoriteEntry<CompetitionId>

export type FavoriteKind = 'team' | 'player' | 'match'

interface FavoritesState {
  teams: FavoriteEntry[]
  players: FavoriteEntry[]
  matches: FollowedMatch[]
}

const LIST = { team: 'teams', player: 'players', match: 'matches' } as const satisfies Record<FavoriteKind, keyof FavoritesState>

const DAY_MS = 24 * 3_600_000

/** A finished match stays in the list this long after its kick-off. */
const FINISHED_KEPT_MS = 3 * DAY_MS

/**
 * Limit for matches no season list knows any more. Long, because the stored
 * date alone does not tell whether a match was played or postponed for months.
 */
const UNKNOWN_KEPT_MS = 300 * DAY_MS

type FavoritesAction =
  | { type: 'TOGGLE'; kind: keyof FavoritesState; entry: FollowedMatch }
  | { type: 'REMOVE'; kind: keyof FavoritesState; id: string }
  | { type: 'MOVE'; kind: keyof FavoritesState; id: string; by: -1 | 1 }
  | { type: 'SYNC_MATCH'; match: SyncedMatch; now: number }

type SyncedMatch = Pick<Match, 'id' | 'utcDate' | 'status'>

interface FavoritesContextValue extends FavoritesState {
  toggle: (kind: FavoriteKind, entry: FollowedMatch) => void
  remove: (kind: FavoriteKind, id: string) => void
  /** Moves an entry one place up (-1) or down (1) in its list. */
  move: (kind: FavoriteKind, id: string, by: -1 | 1) => void
  /** Takes over a moved kick-off from the season list and drops the match some days after it was played. */
  syncMatch: (match: SyncedMatch) => void
  isFavorite: (kind: FavoriteKind, id: string) => boolean
  toggleTeam: (entry: FavoriteEntry) => void
  togglePlayer: (entry: FavoriteEntry) => void
  removeTeam: (id: string) => void
  removePlayer: (id: string) => void
  isTeamFavorite: (id: string) => boolean
  isPlayerFavorite: (id: string) => boolean
}

// v2 stores snapshots. v1 stored bare ids, most of which pointed at the old
// mock catalog and cannot be resolved any more, so v1 data is discarded.
const storageKey = 'football-favorites-v2'
const legacyStorageKey = 'football-favorites'
const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined)

const isEntry = (value: unknown): value is FollowedMatch =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as FavoriteEntry).id === 'string' &&
  typeof (value as FavoriteEntry).name === 'string' &&
  isCompetitionId((value as FollowedMatch).leagueId)

/** One damaged list must not cost the other ones. */
const entriesOf = (list: unknown) => (Array.isArray(list) ? list.filter(isEntry) : [])

/** Clubs and players always have a league: their pages belong to it. */
const inLeagues = (list: unknown) => entriesOf(list).filter((entry): entry is FavoriteEntry => isLeagueId(entry.leagueId))

const EMPTY: FavoritesState = { teams: [], players: [], matches: [] }

function readInitialState(): FavoritesState {
  try {
    localStorage.removeItem(legacyStorageKey)
    const stored = localStorage.getItem(storageKey)
    if (!stored) return EMPTY
    const parsed = JSON.parse(stored) as Partial<Record<keyof FavoritesState, unknown>>
    return {
      teams: inLeagues(parsed.teams),
      players: inLeagues(parsed.players),
      matches: entriesOf(parsed.matches).filter((match) => Date.now() - Date.parse(match.utcDate ?? '') < UNKNOWN_KEPT_MS),
    }
  } catch {
    return EMPTY
  }
}

/** Returns the same state when nothing changed, so repeated calls neither render nor write. */
function syncMatch(state: FavoritesState, { id, utcDate, status }: SyncedMatch, now: number): FavoritesState {
  const stored = state.matches.find((item) => item.id === id)
  if (!stored) return state
  if (status === 'FINISHED' && now - Date.parse(utcDate) > FINISHED_KEPT_MS) {
    return { ...state, matches: state.matches.filter((item) => item !== stored) }
  }
  if (stored.utcDate === utcDate) return state
  return { ...state, matches: state.matches.map((item) => (item === stored ? { ...item, utcDate } : item)) }
}

function reducer(state: FavoritesState, action: FavoritesAction): FavoritesState {
  if (action.type === 'SYNC_MATCH') return syncMatch(state, action.match, action.now)
  const list = state[action.kind]
  switch (action.type) {
    case 'TOGGLE':
      return {
        ...state,
        [action.kind]: list.some((item) => item.id === action.entry.id)
          ? list.filter((item) => item.id !== action.entry.id)
          : [...list, action.entry],
      }
    case 'REMOVE':
      return { ...state, [action.kind]: list.filter((item) => item.id !== action.id) }
    case 'MOVE': {
      const from = list.findIndex((item) => item.id === action.id)
      const to = from + action.by
      if (from < 0 || to < 0 || to >= list.length) return state
      const next = [...list]
      next.splice(to, 0, ...next.splice(from, 1))
      return { ...state, [action.kind]: next }
    }
    default:
      return state
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, readInitialState)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
    } catch {
      // Storage full or blocked: favorites stay for this session only.
    }
  }, [state])

  const value = useMemo<FavoritesContextValue>(
    () => ({
      ...state,
      toggle: (kind, entry) => dispatch({ type: 'TOGGLE', kind: LIST[kind], entry }),
      remove: (kind, id) => dispatch({ type: 'REMOVE', kind: LIST[kind], id }),
      move: (kind, id, by) => dispatch({ type: 'MOVE', kind: LIST[kind], id, by }),
      syncMatch: (match) => dispatch({ type: 'SYNC_MATCH', match, now: Date.now() }),
      isFavorite: (kind, id) => state[LIST[kind]].some((item) => item.id === id),
      toggleTeam: (entry) => dispatch({ type: 'TOGGLE', kind: 'teams', entry }),
      togglePlayer: (entry) => dispatch({ type: 'TOGGLE', kind: 'players', entry }),
      removeTeam: (id) => dispatch({ type: 'REMOVE', kind: 'teams', id }),
      removePlayer: (id) => dispatch({ type: 'REMOVE', kind: 'players', id }),
      isTeamFavorite: (id) => state.teams.some((item) => item.id === id),
      isPlayerFavorite: (id) => state.players.some((item) => item.id === id),
    }),
    [state],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavoritesContext() {
  const context = useContext(FavoritesContext)
  if (!context) {
    throw new Error('useFavorites must be used within FavoritesProvider')
  }
  return context
}
