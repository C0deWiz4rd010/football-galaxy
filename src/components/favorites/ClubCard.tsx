import type { ReactNode } from 'react'

import { Link } from 'react-router-dom'

import { kickoffLabel } from '@/components/league/matchLabels'
import { AssetImage } from '@/components/shared/AssetImage'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { FormDots } from '@/components/shared/FormDots'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { FavoriteEntry } from '@/contexts/FavoritesContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useClubCup } from '@/hooks/queries/cups'
import { useLeagueTable } from '@/hooks/queries/football'
import { getCompetition, isCupId } from '@/lib/competitions'
import { getLeague } from '@/lib/leagues'
import { splitMatches } from '@/lib/matches'
import { matchPath } from '@/lib/matchPath'
import { formatDate } from '@/lib/utils'
import { createTeamCrest, initialsFromName } from '@/lib/visualAssets'
import type { Match } from '@/services/types'

import { MoveButtons } from './MoveButtons'

const shortName = (team: Match['homeTeam']) => team.shortName || team.name

function Pairing({ match }: { match: Match }) {
  const scored = match.status !== 'SCHEDULED' && match.homeScore !== undefined && match.awayScore !== undefined
  const path = matchPath(match)
  const pairing = (
    <>
      {shortName(match.homeTeam)}{' '}
      <span className={scored ? 'font-mono font-bold tabular-nums' : 'text-muted-foreground'}>{scored ? `${match.homeScore}:${match.awayScore}` : '–'}</span>{' '}
      {shortName(match.awayTeam)}
    </>
  )
  if (!path) return <p className="font-medium">{pairing}</p>
  return (
    <Link to={path} className="-my-1 flex min-h-11 flex-wrap items-center gap-x-1 rounded-sm font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {pairing}
    </Link>
  )
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-2xs font-semibold uppercase tracking-eyebrow text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  )
}

/** Names the cup beside a date; league matches need no name on this card. */
const cupName = (match: Match) => (isCupId(match.leagueId) ? `${getCompetition(match.leagueId).name} · ` : '')

/** A followed club at a glance: table place, league form, next match and last result in league and Europe. */
export function ClubCard({ entry, index, total, onMove }: { entry: FavoriteEntry; index: number; total: number; onMove: (by: -1 | 1) => void }) {
  const { t } = useLocale()
  const { summary, matches, matchesQuery, official, live } = useLeagueTable(entry.leagueId)
  const standing = (live?.standings ?? official).find((row) => row.team.id === entry.id)
  const european = useClubCup(entry.id)
  const inLeague = (matches ?? []).filter((match) => match.homeTeam.id === entry.id || match.awayTeam.id === entry.id)
  const { upcoming, results } = splitMatches([...inLeague, ...(european.matches ?? [])])
  const running = upcoming.find((match) => match.status === 'LIVE')
  const next = running ?? upcoming[0]
  const last = results[0]
  const failed: Array<{ refetch: () => unknown }> = [summary, matchesQuery].filter((query) => query.isError && !query.data)
  // Without them "next match" could be wrong, so the card says so.
  if (european.isError) failed.push(european)

  return (
    <li className="stat-card grid grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
      <div className="min-w-0">
        <div className="flex items-start gap-1">
          <h3 className="min-w-0 flex-1">
            <Link
              to={`/${entry.leagueId}/team/${entry.id}`}
              className="flex min-h-11 items-center gap-3 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <AssetImage src={entry.image} fallbackSrc={createTeamCrest(initialsFromName(entry.name))} alt="" width={40} height={40} className="size-10 shrink-0 object-contain" />
              <span className="min-w-0">
                <span className="block break-words font-semibold leading-tight">{entry.name}</span>
                <span className="block text-xs text-muted-foreground">{[getLeague(entry.leagueId).name, european.cup?.name].filter(Boolean).join(' · ')}</span>
              </span>
            </Link>
          </h3>
          <FavoriteStar kind="team" entry={entry} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {standing ? (
            <>
              <span className="font-semibold tabular-nums">{t('standingShort', { position: standing.position, points: standing.points })}</span>
              {live?.playing.size ? <span className="rounded-sm bg-live/12 px-1.5 text-2xs font-semibold text-live">{t('liveShort')}</span> : null}
              <FormDots form={standing.form} />
            </>
          ) : summary.isPending ? (
            <Skeleton className="h-5 w-40" />
          ) : summary.data ? (
            <span className="text-muted-foreground">{t('noTableContext')}</span>
          ) : null}
          <MoveButtons name={entry.name} index={index} total={total} onMove={onMove} className="-my-1 ml-auto" />
        </div>
      </div>

      {matches ? (
        <dl className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-2 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          <Fact label={t(running ? 'runningMatch' : 'nextMatch')}>
            {next ? (
              <>
                <Pairing match={next} />
                {running ? (
                  <p className="font-semibold text-live">{running.minute === 'HT' ? t('halftimeShort') : running.minute || t('liveShort')}</p>
                ) : (
                  <p className="text-muted-foreground">{cupName(next)}{kickoffLabel(next, t)}</p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">{t('noNextMatch')}</p>
            )}
          </Fact>
          <Fact label={t('lastResult')}>
            {last ? (
              <>
                <Pairing match={last} />
                <p className="text-muted-foreground">{cupName(last)}{formatDate(last.utcDate)}</p>
              </>
            ) : (
              <p className="text-muted-foreground">{t('noLastResult')}</p>
            )}
          </Fact>
        </dl>
      ) : matchesQuery.isPending ? (
        <div role="status" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : null}

      {failed.length ? (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm lg:col-span-2">
          <p className="text-warning-fg">{t('loadFailedTitle')}</p>
          <Button variant="outline" className="h-11" onClick={() => failed.forEach((query) => void query.refetch())}>
            {t('retry')}
          </Button>
        </div>
      ) : null}
    </li>
  )
}
