import { useCallback, useMemo, useState } from 'react'

import { AlertCircle, RadioTower } from 'lucide-react'

import { PageWrapper } from '@/components/layout/PageWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { Freshness } from '@/components/shared/Freshness'
import { PageSection } from '@/components/shared/PageSection'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import {
  LiveMatchCardSkeleton,
  LiveMatchGrid,
} from '@/features/live/LiveTicker'
import { useLatestBoard, useTodayBoard } from '@/hooks/queries/scores'
import { useScoreAnnouncements } from '@/hooks/useScoreAnnouncements'
import { getLeague, leagues } from '@/lib/leagues'
import { sortForTicker } from '@/lib/liveScores'
import { cn } from '@/lib/utils'
import type { LeagueId, Match } from '@/services/types'

type LeagueFilter = LeagueId | 'all'

const ALL_LEAGUES = leagues.map((league) => league.id)

function FilterChip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean
  color?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active
          ? 'border-primary/50 bg-primary/12 text-foreground'
          : 'border-border/60 bg-background/40 text-muted-foreground hover:text-foreground',
      )}
      // League colour only on the border: as text it fails contrast on dark surfaces.
      style={active && color ? { borderColor: `${color}99` } : undefined}
    >
      {children}
    </button>
  )
}

export default function LiveScoresPage() {
  const { t } = useLocale()
  const [filter, setFilter] = useState<LeagueFilter>('all')
  const visible = useMemo(() => (filter === 'all' ? ALL_LEAGUES : [filter]), [filter])
  const today = useTodayBoard(visible)
  const noneToday = !today.isPending && today.matches.length === 0
  const latest = useLatestBoard(visible, noneToday)
  const board = noneToday ? latest : today

  const matches = useMemo(() => sortForTicker(board.matches), [board.matches])
  const liveCount = matches.filter((match) => match.status === 'LIVE').length
  const failed = [...new Set([...today.failed, ...(noneToday ? latest.failed : [])])]
  const refresh = () => {
    today.refetch()
    if (noneToday) latest.refetch()
  }
  const describeScore = useCallback(
    (match: Match) =>
      t('scoreUpdate', { home: match.homeTeam.name, away: match.awayTeam.name, homeScore: match.homeScore ?? 0, awayScore: match.awayScore ?? 0 }),
    [t],
  )
  const announcement = useScoreAnnouncements(today.matches, describeScore)

  return (
    <PageWrapper>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div className="space-y-4">
        <section className="stat-card app-grid-lines overflow-hidden rounded-xl p-4 shadow-fg-2 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-live/12 text-live">
              <RadioTower className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">{t('liveScores')}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{t('liveScoresSubtitle')}</p>
            </div>
          </div>
          <Freshness
            fetchedAt={board.fetchedAt}
            servedStale={board.servedStale}
            liveLabel={liveCount ? t('liveCount', { count: liveCount }) : undefined}
            source="ESPN"
            isFetching={board.isFetching}
            onRefresh={refresh}
            className="mt-3"
          />

          <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>
              {t('allLeagues')}
            </FilterChip>
            {leagues.map((league) => (
              <FilterChip key={league.id} active={filter === league.id} color={league.color} onClick={() => setFilter(league.id)}>
                {league.abbreviation}
              </FilterChip>
            ))}
          </div>
        </section>

        {failed.length ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning-fg">
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            <p className="flex-1">{t('someLeaguesUnavailable', { leagues: failed.map((id) => getLeague(id).name).join(', ') })}</p>
            <Button variant="outline" size="sm" onClick={refresh}>
              {t('retry')}
            </Button>
          </div>
        ) : null}

        <PageSection>
          {matches.length ? (
            <>
              {noneToday ? (
                <div className="mb-3">
                  <p className="text-sm text-muted-foreground">{t('liveScoresEmpty')}</p>
                  <h2 className="text-lg font-semibold tracking-tight">{t('latestMatchday')}</h2>
                </div>
              ) : null}
              <LiveMatchGrid matches={matches} showDate={noneToday} />
            </>
          ) : board.isPending ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <LiveMatchCardSkeleton key={index} />
              ))}
            </div>
          ) : failed.length === visible.length ? (
            <EmptyState icon={AlertCircle} title={t('liveScoresError')} description={t('loadFailedDescription')} />
          ) : (
            <EmptyState icon={RadioTower} title={t('liveScoresEmpty')} description={t('liveScoresEmptyHint')} />
          )}
        </PageSection>
      </div>
    </PageWrapper>
  )
}
