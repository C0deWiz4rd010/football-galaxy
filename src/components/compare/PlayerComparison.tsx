import { useMemo } from 'react'

import { useQueries } from '@tanstack/react-query'

import { clubLines } from '@/components/charts/chartTheme'
import { ProfileRadar } from '@/components/charts/ProfileRadar'
import { AssetImage } from '@/components/shared/AssetImage'
import { FormBadge } from '@/components/shared/FormBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDataSource } from '@/contexts/DataSourceContext'
import { useLocale } from '@/contexts/LocaleContext'
import { playerLogQuery } from '@/hooks/queries/clubs'
import { footballQueries, useLeagueSummaries } from '@/hooks/queries/football'
import { getPlayerPhotoSources } from '@/lib/assetSources'
import { buildMetricPools, comparablePool, percentileRank, playerMetrics } from '@/lib/percentiles'
import { playerForm } from '@/lib/playerForm'
import { positionShortKey } from '@/lib/positions'
import { createPlayerAvatar, initialsFromName } from '@/lib/visualAssets'
import { isNotFoundError } from '@/services/errors'
import type { Player } from '@/services/types'

import { ColumnHead } from './ColumnHead'
import { CompareTable, type CompareRow } from './CompareTable'
import type { Entry } from './useCompareEntries'

const perMatch = (value: number, { stats }: Player) => (stats.appearances ? value / stats.appearances : undefined)

export function PlayerComparison({ entries, onRemove }: { entries: Entry[]; onRemove: (slot: number) => void }) {
  const { t } = useLocale()
  const { season } = useDataSource()
  const queries = useQueries({ queries: entries.map(({ leagueId, id }) => footballQueries.player(leagueId, season, id)) })
  const logs = useQueries({ queries: entries.map(({ leagueId, id }) => playerLogQuery(leagueId, season, id)) })
  const players = queries.map((query) => query.data)
  const forms = entries.map((_, index) => {
    const player = players[index]
    const matches = logs[index]?.data?.matches
    return player && matches ? playerForm(matches, player.position) : undefined
  })

  const { summaries } = useLeagueSummaries([...new Set(entries.map((entry) => entry.leagueId))])
  const teams = useMemo(() => new Map(summaries.flatMap((summary) => summary.teams).map((team) => [team.id, team])), [summaries])
  const pools = useMemo(() => {
    const pool = comparablePool(summaries.flatMap((summary) => summary.playerPool.map((entry) => entry.player)))
    return pool.length ? buildMetricPools(pool) : undefined
  }, [summaries])

  const row = (label: string, value: (player: Player) => number | undefined, options: Partial<CompareRow> = {}): CompareRow => ({
    label,
    values: players.map((player) => player && value(player)),
    best: 'high',
    ...options,
  })
  const rows: CompareRow[] = [
    row(t('goals'), ({ stats }) => stats.goals),
    row(t('assists'), ({ stats }) => stats.assists),
    row(t('contributionHelper'), (player) => perMatch(player.stats.goals + player.stats.assists, player), { digits: 2 }),
    row(t('appearancesLabel'), ({ stats }) => stats.appearances),
    row(t('startsLabel'), ({ stats }) => stats.starts),
    row(t('yellowCards'), ({ stats }) => stats.yellowCards, { best: undefined }),
    {
      label: t('formLastFive'),
      values: forms.map((form) => form?.score),
      render: (index) => (forms[index] ? <FormBadge form={forms[index]} variant="full" /> : logs[index]?.isPending ? <Skeleton className="mx-auto h-6 w-16" /> : '–'),
    },
  ]

  const compared = players.flatMap((player, index) => (player ? [{ player, slot: entries[index]!.slot }] : []))
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="stat-card">
        <CompareTable
          caption={t('compareHeading')}
          rows={rows}
          heads={entries.map(({ slot, id, leagueId }, index) => {
            const player = players[index]
            const query = queries[index]!
            const team = player && teams.get(player.teamId)
            const missing = isNotFoundError(query.error)
            return (
              <ColumnHead
                key={id}
                slot={slot}
                name={player?.name ?? (query.isPending ? t('loading') : t(missing ? 'playerNotFound' : 'notLoaded'))}
                detail={player && [t(positionShortKey[player.position]), team?.shortName].filter(Boolean).join(' · ')}
                to={player && `/${leagueId}/player/${id}`}
                onRemove={() => onRemove(slot)}
                image={
                  player ? (
                    <AssetImage
                      src={player.photo}
                      fallbackSrc={[...getPlayerPhotoSources(player), createPlayerAvatar(initialsFromName(player.name), team?.primaryColor)]}
                      alt=""
                      className="size-14 rounded-full bg-muted object-cover"
                    />
                  ) : query.isPending ? (
                    <Skeleton className="size-14 rounded-full" />
                  ) : null
                }
                note={
                  query.isError && !player && !missing ? (
                    <Button variant="outline" className="h-11 px-2 text-xs" onClick={() => void query.refetch()}>{t('retry')}</Button>
                  ) : null
                }
              />
            )
          })}
        />
      </section>

      {pools && compared.length ? (
        <section className="stat-card" aria-labelledby="compare-radar-heading">
          <h2 id="compare-radar-heading" className="text-lg font-semibold tracking-tight">{t('percentileEyebrow')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('percentileLeadersSubtitle')}</p>
          <ProfileRadar
            height={360}
            valueSuffix=" / 100"
            data={playerMetrics.map((metric) => ({
              name: t(metric.labelKey),
              ...Object.fromEntries(compared.map(({ player, slot }) => [`s${slot}`, percentileRank(pools.get(metric.key) ?? [], metric.value(player))])),
            }))}
            series={compared.map(({ player, slot }) => ({ key: `s${slot}`, name: player.name, color: clubLines[slot] }))}
          />
        </section>
      ) : null}
    </div>
  )
}
