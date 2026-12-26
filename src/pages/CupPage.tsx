import { useMemo, type ReactNode } from 'react'

import { CupTable } from '@/components/cup/CupTable'
import { KnockoutBoard } from '@/components/cup/KnockoutBoard'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { CompetitionSwitcher } from '@/components/league/LeagueSwitcher'
import { MatchweekCard } from '@/components/league/MatchweekCard'
import { Freshness } from '@/components/shared/Freshness'
import { ErrorState } from '@/components/shared/StatusStates'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDataSource } from '@/contexts/DataSourceContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useCupMatches, useCupTable } from '@/hooks/queries/cups'
import { useTodayScores } from '@/hooks/queries/scores'
import { useFavorites } from '@/hooks/useFavorites'
import { useUrlState } from '@/hooks/useUrlState'
import { cups, getCompetition } from '@/lib/competitions'
import { cupRounds, knockoutRounds } from '@/lib/cups'
import { seasonInfo } from '@/lib/season'
import type { CupId } from '@/services/types'

const TABS = ['matches', 'table', 'knockout'] as const
type Tab = (typeof TABS)[number]

/** One European cup: rounds with their matches, the league phase and the knockout ties. */
export default function CupPage({ cupId }: { cupId: CupId }) {
  const { t } = useLocale()
  const { season } = useDataSource()
  const cup = getCompetition(cupId)
  const table = useCupTable(cupId)
  const matchesQuery = useCupMatches(cupId)
  const scores = useTodayScores(cupId)
  const { teams } = useFavorites()
  const [tab, setTab] = useUrlState<Tab>('tab', TABS, 'matches')

  const matches = matchesQuery.data
  const rounds = useMemo(() => cupRounds(matches ?? []), [matches])
  const knockout = useMemo(() => knockoutRounds(matches ?? []), [matches])
  const followed = useMemo(() => new Set(teams.map((team) => team.id)), [teams])
  const liveCount = scores.data?.matches.filter((match) => match.status === 'LIVE').length ?? 0
  const refresh = () => [table, matchesQuery, scores].forEach((query) => void query.refetch())
  const matchesPart = (content: ReactNode) =>
    matches ? content : matchesQuery.isError ? <ErrorState title={t('cupUnavailable')} onRetry={() => void matchesQuery.refetch()} /> : <Skeleton className="h-96 rounded-lg" />

  return (
    <PageWrapper>
      <div className="space-y-4">
        <CompetitionSwitcher activeId={cupId} items={cups} label={t('cupSwitcher')} />
        <section
          className="stat-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-4 shadow-fg-2 sm:p-5"
          style={{ backgroundImage: `radial-gradient(circle at top right, ${cup.color}18, transparent 26%)` }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <img src={cup.logo} alt="" width={56} height={56} className="size-14 shrink-0 rounded-lg bg-white/90 object-contain p-1.5 ring-1 ring-border" />
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{t('europeanCups')}</p>
              <h1 className="text-2xl font-semibold tracking-tight">{cup.name}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge>{seasonInfo(season).label}</Badge>
            <Freshness
              fetchedAt={liveCount ? scores.data?.fetchedAt : table.data?.fetchedAt}
              servedStale={liveCount ? scores.data?.servedStale : table.data?.servedStale}
              liveLabel={liveCount ? t('liveCount', { count: liveCount }) : undefined}
              source="ESPN"
              isFetching={table.isFetching || matchesQuery.isFetching || scores.isFetching}
              onRefresh={refresh}
            />
          </div>
        </section>

        <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
          <TabsList aria-label={t('cupSections')} className="flex h-auto w-full sm:inline-flex sm:w-auto">
            {([['matches', 'tabMatches'], ['table', 'leaguePhase'], ['knockout', 'knockoutPhase']] as const).map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="min-h-11 flex-1 px-1.5 sm:px-4">
                {t(label)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="matches">{matchesPart(<MatchweekCard weeks={rounds} />)}</TabsContent>
          <TabsContent value="table">
            {table.standings ? (
              <CupTable standings={table.standings} title={t('leaguePhase')} marked={followed} />
            ) : table.isError ? (
              <ErrorState title={t('cupUnavailable')} onRetry={() => void table.refetch()} />
            ) : (
              <Skeleton className="h-[40rem] rounded-lg" />
            )}
          </TabsContent>
          <TabsContent value="knockout">{matchesPart(<KnockoutBoard rounds={knockout} />)}</TabsContent>
        </Tabs>
      </div>
    </PageWrapper>
  )
}
