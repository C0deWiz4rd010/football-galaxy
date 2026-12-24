import { useEffect } from 'react'

import { Link } from 'react-router-dom'

import { calledOffKey, kickoffLabel } from '@/components/league/matchLabels'
import { AssetImage } from '@/components/shared/AssetImage'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import type { FavoriteEntry, FollowedMatch } from '@/contexts/FavoritesContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useMatches } from '@/hooks/queries/football'
import { useDayScores } from '@/hooks/queries/scores'
import { useFavorites } from '@/hooks/useFavorites'
import { isCupId } from '@/lib/competitions'
import { getLeague, isLeagueId } from '@/lib/leagues'
import { matchPath } from '@/lib/matchPath'
import { localDayKey } from '@/lib/matches'
import { createPlayerAvatar, initialsFromName } from '@/lib/visualAssets'

import { MoveButtons } from './MoveButtons'

const linkClass =
  'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function PlayerRow({ entry, index, total, onMove }: { entry: FavoriteEntry; index: number; total: number; onMove: (by: -1 | 1) => void }) {
  return (
    <li className="flex items-center gap-1 py-2">
      <Link to={`/${entry.leagueId}/player/${entry.id}`} className={linkClass}>
        <AssetImage src={entry.image} fallbackSrc={createPlayerAvatar(initialsFromName(entry.name))} alt="" width={40} height={40} className="size-10 shrink-0 rounded-md object-cover" />
        <span className="min-w-0">
          <span className="block break-words text-sm font-semibold leading-tight">{entry.name}</span>
          <span className="block text-xs text-muted-foreground">{getLeague(entry.leagueId).name}</span>
        </span>
      </Link>
      <MoveButtons name={entry.name} index={index} total={total} onMove={onMove} />
      <FavoriteStar kind="player" entry={entry} />
    </li>
  )
}

export function MatchRow({ entry }: { entry: FollowedMatch & { utcDate: string } }) {
  const { t } = useLocale()
  const { syncMatch } = useFavorites()
  const { data: matches } = useMatches(isLeagueId(entry.leagueId) ? entry.leagueId : undefined)
  // One day instead of a whole cup season; a cup match hardly ever moves to another day.
  const { data: cupDay } = useDayScores(isCupId(entry.leagueId) ? entry.leagueId : undefined, localDayKey(entry.utcDate))
  const match = (matches ?? cupDay?.matches)?.find((item) => item.id === entry.id)
  useEffect(() => {
    if (match) syncMatch(match)
  }, [match, syncMatch])
  // The stored kick-off is only a snapshot: the match may have been moved since.
  const { utcDate, timeTbd } = match ?? { utcDate: entry.utcDate, timeTbd: undefined }
  const score = match && match.homeScore !== undefined && match.awayScore !== undefined ? `${match.homeScore}:${match.awayScore}` : null
  const running = match?.status === 'LIVE'
  return (
    <li className="flex items-center gap-1 py-2">
      <Link to={matchPath(entry) ?? `/?date=${localDayKey(utcDate)}`} className={linkClass}>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold leading-tight">{entry.name}</span>
          <span className="block text-xs text-muted-foreground">
            {match?.status === 'POSTPONED' ? `${t(calledOffKey(match.calledOff))} · ` : null}
            {kickoffLabel({ utcDate, timeTbd }, t)}
          </span>
        </span>
        {score && (running || match?.status === 'FINISHED') ? (
          <span className={running ? 'text-right text-live' : 'text-right'}>
            <span className="block font-mono text-sm font-bold tabular-nums">{score}</span>
            {running ? <span className="block text-2xs font-semibold">{match.minute === 'HT' ? t('halftimeShort') : match.minute || t('liveShort')}</span> : null}
          </span>
        ) : null}
      </Link>
      <FavoriteStar kind="match" entry={entry} />
    </li>
  )
}
