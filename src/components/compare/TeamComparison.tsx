import { useQueries } from '@tanstack/react-query'

import { FormDots } from '@/components/shared/FormDots'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDataSource } from '@/contexts/DataSourceContext'
import { useLocale } from '@/contexts/LocaleContext'
import { footballQueries } from '@/hooks/queries/football'
import { clubResults, recordOf } from '@/lib/clubRecord'
import { getLeague } from '@/lib/leagues'
import { formFromMatches } from '@/services/footballData'

import { ColumnHead } from './ColumnHead'
import { CompareTable } from './CompareTable'
import type { Entry } from './useCompareEntries'

export function TeamComparison({ entries, onRemove }: { entries: Entry[]; onRemove: (slot: number) => void }) {
  const { t } = useLocale()
  const { season } = useDataSource()
  // One entry per league, or the same query would be observed twice.
  const leagueIds = [...new Set(entries.map((entry) => entry.leagueId))]
  const summaries = useQueries({ queries: leagueIds.map((leagueId) => footballQueries.summary(leagueId, season)) })
  const schedules = useQueries({ queries: leagueIds.map((leagueId) => footballQueries.matches(leagueId, season)) })

  const columns = entries.map((entry) => {
    const at = leagueIds.indexOf(entry.leagueId)
    const summary = summaries[at]!
    const matches = schedules[at]!.data
    const standing = summary.data?.standings.find((row) => row.team.id === entry.id)
    return {
      ...entry,
      summary,
      schedule: schedules[at]!,
      standing,
      home: matches && recordOf(clubResults(matches, entry.id, 'home')),
      away: matches && recordOf(clubResults(matches, entry.id, 'away')),
      shutouts: matches && clubResults(matches, entry.id).filter((result) => result.goalsAgainst === 0).length,
      form: matches && formFromMatches(matches, entry.id),
    }
  })
  const each = (value: (column: (typeof columns)[number]) => number | undefined) => columns.map(value)
  const ratio = (value: number | undefined, played: number | undefined) => (value === undefined || !played ? undefined : value / played)

  return (
    <section className="stat-card mx-auto max-w-4xl">
      <CompareTable
        caption={t('compareHeading')}
        heads={columns.map(({ slot, id, leagueId, standing, summary, schedule }) => (
          <ColumnHead
            key={id}
            slot={slot}
            name={standing?.team.name ?? (summary.isPending ? t('loading') : t(summary.data ? 'teamNotFound' : 'notLoaded'))}
            detail={getLeague(leagueId).name}
            to={standing && `/${leagueId}/team/${id}`}
            image={standing ? <TeamCrest team={standing.team} size={48} /> : summary.isPending ? <Skeleton className="size-12 rounded-full" /> : null}
            onRemove={() => onRemove(slot)}
            note={
              (summary.isError && !summary.data) || (schedule.isError && !schedule.data) ? (
                <Button
                  variant="outline"
                  className="h-11 px-2 text-xs"
                  onClick={() => [summary, schedule].filter((query) => query.isError).forEach((query) => void query.refetch())}
                >
                  {t('retry')}
                </Button>
              ) : null
            }
          />
        ))}
        rows={[
          // Places of different leagues do not compare.
          { label: t('leaguePosition'), values: each(({ standing }) => standing?.position), best: leagueIds.length === 1 ? 'low' : undefined },
          { label: t('sortPoints'), values: each(({ standing }) => standing?.points), best: leagueIds.length === 1 ? 'high' : undefined },
          { label: t('pointsPerMatch'), values: each(({ standing }) => ratio(standing?.points, standing?.played)), best: 'high', digits: 2 },
          { label: t('goalsPerGame'), values: each(({ standing }) => ratio(standing?.goalsFor, standing?.played)), best: 'high', digits: 2 },
          { label: t('concededPerMatch'), values: each(({ standing }) => ratio(standing?.goalsAgainst, standing?.played)), best: 'low', digits: 2 },
          { label: t('cleanSheets'), values: each(({ shutouts }) => shutouts), best: 'high' },
          { label: t('homePointsPerMatch'), values: each(({ home }) => ratio(home?.points, home?.played)), best: 'high', digits: 2 },
          { label: t('awayPointsPerMatch'), values: each(({ away }) => ratio(away?.points, away?.played)), best: 'high', digits: 2 },
          {
            label: t('recentForm'),
            values: columns.map(() => undefined),
            render: (index) => {
              const { form, leagueId, schedule } = columns[index]!
              return form?.length ? <FormDots form={form} leagueId={leagueId} className="flex-wrap justify-center gap-px sm:gap-0.5" /> : schedule.isPending ? <Skeleton className="mx-auto h-5 w-20" /> : '–'
            },
          },
        ]}
      />
    </section>
  )
}
