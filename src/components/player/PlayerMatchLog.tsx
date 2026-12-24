import { useState } from 'react'

import { Link } from 'react-router-dom'

import { resultTone } from '@/components/league/tableStyles'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'
import type { usePlayerLog } from '@/hooks/queries/clubs'
import { matchPath } from '@/lib/matchPath'
import { cn, formatDate } from '@/lib/utils'
import type { Player, PlayerMatch } from '@/services/types'

const FIRST_ROWS = 8

function Cards({ match }: { match: PlayerMatch }) {
  const { t } = useLocale()
  if (!match.yellowCards && !match.redCards) return null
  return (
    <span role="img" aria-label={[match.yellowCards && t('eventYellow'), match.redCards && t('eventRed')].filter(Boolean).join(', ')} className="inline-flex gap-0.5">
      {match.yellowCards ? <span className="h-3 w-2 rounded-[1px] bg-yellow-400" /> : null}
      {match.redCards ? <span className="h-3 w-2 rounded-[1px] bg-red-500" /> : null}
    </span>
  )
}

/** Every league match the player took part in; a row opens the match. */
export function PlayerMatchLog({ player, clubName, log }: { player: Player; clubName: string; log: ReturnType<typeof usePlayerLog> }) {
  const { t } = useLocale()
  const [all, setAll] = useState(false)
  const matches = log.data?.matches ?? []
  const isKeeper = player.position === 'GK'
  const cell = 'px-1.5 text-right tabular-nums sm:px-3'
  const zeroMuted = (value: number | undefined) => <span className={value ? 'font-bold' : 'text-muted-foreground'}>{value ?? '–'}</span>
  return (
    <section className="stat-card" aria-labelledby="match-log-heading">
      <h2 id="match-log-heading" className="text-lg font-semibold tracking-tight">{t('matchLog')}</h2>
      {log.isPending ? (
        <Skeleton className="mt-3 h-80" />
      ) : log.isError && !log.data ? (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-3">
          <p className="text-sm text-warning-fg">{t('playerLogFailed')}</p>
          <Button variant="outline" className="h-11" onClick={() => void log.refetch()}>{t('retry')}</Button>
        </div>
      ) : matches.length ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{t('matchLogHint')}</p>
          <table className="mt-2 w-full text-sm">
            <thead className="border-b border-border/50 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 text-left font-medium">{t('opponent')}</th>
                <th scope="col" className={cn(cell, 'font-medium')}>{t('resultColumn')}</th>
                {isKeeper ? (
                  <th scope="col" className={cn(cell, 'font-medium')}>{t('statSaves')}</th>
                ) : (
                  <>
                    <th scope="col" className={cn(cell, 'font-medium')}>{t('goals')}</th>
                    <th scope="col" className={cn(cell, 'font-medium')}>
                      <abbr title={t('assists')} className="no-underline">{t('colAssists')}</abbr>
                    </th>
                    <th scope="col" className={cn(cell, 'hidden font-medium sm:table-cell md:hidden lg:table-cell')}>{t('statShots')}</th>
                    <th scope="col" className={cn(cell, 'hidden font-medium lg:table-cell')}>{t('statShotsOnTarget')}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(all ? matches : matches.slice(0, FIRST_ROWS)).map((match) => {
                const result = match.goalsFor > match.goalsAgainst ? 'W' : match.goalsFor === match.goalsAgainst ? 'D' : 'L'
                const score = match.isHome ? `${match.goalsFor}:${match.goalsAgainst}` : `${match.goalsAgainst}:${match.goalsFor}`
                const [home, away] = match.isHome ? [clubName, match.opponent.name] : [match.opponent.name, clubName]
                return (
                  <tr key={match.matchId} className="relative focus-within:bg-foreground/5 hover:bg-foreground/5">
                    <td className="w-full max-w-0 py-2 compact:py-1">
                      <Link
                        to={matchPath({ id: match.matchId, leagueId: player.leagueId }) ?? '#'}
                        aria-label={t('openMatch', { home, away, text: score })}
                        className="flex items-center gap-2 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                      >
                        <TeamCrest team={match.opponent} size={24} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate font-medium">{match.opponent.name}</span>
                            <Cards match={match} />
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {t(match.isHome ? 'scopeHome' : 'scopeAway')} · {formatDate(match.utcDate)}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className={cell}>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-mono font-semibold">{score}</span>
                        <span className={cn('grid size-[1.125rem] place-items-center rounded-xs text-2xs font-bold leading-none', resultTone[result])}>{t(`result${result}`)}</span>
                      </span>
                    </td>
                    {isKeeper ? (
                      <td className={cell}>{zeroMuted(match.saves)}</td>
                    ) : (
                      <>
                        <td className={cell}>{zeroMuted(match.goals)}</td>
                        <td className={cell}>{zeroMuted(match.assists)}</td>
                        <td className={cn(cell, 'hidden sm:table-cell md:hidden lg:table-cell')}>{zeroMuted(match.shots)}</td>
                        <td className={cn(cell, 'hidden lg:table-cell')}>{zeroMuted(match.shotsOnTarget)}</td>
                      </>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!all && matches.length > FIRST_ROWS ? (
            <Button variant="outline" className="mt-3 h-11 w-full" onClick={() => setAll(true)}>
              {t('showMore', { count: matches.length - FIRST_ROWS })}
            </Button>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{t(player.stats.appearances ? 'playerLogMissing' : 'noAppearancesYet')}</p>
      )}
    </section>
  )
}
