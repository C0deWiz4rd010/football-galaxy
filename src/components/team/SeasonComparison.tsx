import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { signed } from '@/components/league/tableStyles'
import { useLocale } from '@/contexts/LocaleContext'
import { usePreviousSeason } from '@/hooks/queries/clubs'
import { clubResults, recordOf, type ClubRecord } from '@/lib/clubRecord'
import { seasonInfo, currentSeasonId } from '@/lib/season'
import { cn } from '@/lib/utils'
import type { MessageKey } from '@/i18n/de'
import type { LeagueId, Match } from '@/services/types'

const ROWS: Array<{ key: keyof ClubRecord; label: MessageKey; lowerIsBetter?: boolean }> = [
  { key: 'points', label: 'sortPoints' },
  { key: 'won', label: 'wins' },
  { key: 'goalsFor', label: 'goalsScored' },
  { key: 'goalsAgainst', label: 'goalsConceded', lowerIsBetter: true },
]

/** This season against the last one after the same number of matches, so the numbers are comparable. */
export function SeasonComparison({ leagueId, teamId, matches }: { leagueId: LeagueId; teamId: string; matches?: Match[] }) {
  const { t } = useLocale()
  const { data: previous, isPending, isError, refetch } = usePreviousSeason(leagueId, teamId)
  const now = useMemo(() => recordOf(clubResults(matches ?? [], teamId)), [matches, teamId])
  const before = useMemo(() => recordOf(previous?.results.slice(0, now.played) ?? []), [now.played, previous])
  const cell = 'w-[4.5rem] py-2.5 pl-1 text-right tabular-nums'
  return (
    <section className="stat-card" aria-labelledby="season-comparison-heading">
      <h2 id="season-comparison-heading" className="text-lg font-semibold tracking-tight">{t('seasonComparison')}</h2>
      {isError && !previous ? (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-3">
          <p className="text-sm text-warning-fg">{t('previousSeasonFailed')}</p>
          <Button variant="outline" className="h-11" onClick={() => void refetch()}>{t('retry')}</Button>
        </div>
      ) : isPending || !matches ? (
        <Skeleton className="mt-3 h-44" />
      ) : !previous ? (
        <p className="mt-2 text-sm text-muted-foreground">{t('previousSeasonElsewhere')}</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('previousSeasonFinal', { season: previous.label, position: previous.position, points: previous.points })}
          </p>
          {before.played ? (
            <table className="mt-2 w-full text-sm">
              <caption className="pb-1 text-left text-xs text-muted-foreground">{t('afterMatches', { count: before.played })}</caption>
              <thead className="border-b border-border/50 text-xs text-muted-foreground">
                <tr>
                  <td />
                  <th scope="col" className={cell}>{previous.label}</th>
                  <th scope="col" className={cell}>{seasonInfo(currentSeasonId()).label}</th>
                  <th scope="col" className={cell}>{t('difference')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {ROWS.map(({ key, label, lowerIsBetter }) => {
                  const change = now[key] - before[key]
                  const better = lowerIsBetter ? change < 0 : change > 0
                  return (
                    <tr key={key}>
                      <th scope="row" className="py-2.5 text-left font-medium">{t(label)}</th>
                      <td className={cn(cell, 'text-muted-foreground')}>{before[key]}</td>
                      <td className={cn(cell, 'font-bold')}>{now[key]}</td>
                      <td className={cn(cell, 'font-semibold', change === 0 ? 'text-muted-foreground' : better ? 'text-success-fg' : 'text-danger-fg')}>
                        {signed(change)}
                        {change ? <span className="sr-only"> ({t(better ? 'betterThanBefore' : 'worseThanBefore')})</span> : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">{t('chartNeedsMatches')}</p>
          )}
        </>
      )}
    </section>
  )
}
