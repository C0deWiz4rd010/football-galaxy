import { useMemo } from 'react'

import { AlertCircle } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import WelcomeClubPicker from '@/components/favorites/WelcomeClubPicker'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { Freshness } from '@/components/shared/Freshness'
import { DateStrip, DayPicker } from '@/components/today/DateStrip'
import { DayGroups } from '@/components/today/DayGroups'
import { dayNameKey, formatDay, searchForDay } from '@/components/today/dayLinks'
import { EmptyDay } from '@/components/today/EmptyDay'
import { EmptyFilter } from '@/components/today/EmptyFilter'
import { FailedLeagues } from '@/components/today/FailedLeagues'
import { MatchListSkeleton } from '@/components/today/MatchList'
import { useKeepFocus } from '@/components/today/useKeepFocus'
import { useNewGoals } from '@/hooks/useNewGoals'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { useDayBoard } from '@/hooks/queries/scores'
import { useFavorites } from '@/hooks/useFavorites'
import { useNow } from '@/hooks/useNow'
import { useUrlState } from '@/hooks/useUrlState'
import type { MessageKey } from '@/i18n/de'
import { competitions, isCupId } from '@/lib/competitions'
import { filterMatches, groupDay, isAfterMidnight, TODAY_FILTERS, type TodayFilter } from '@/lib/today'
import { cn } from '@/lib/utils'
import { requestedDay } from '@/services/espn/endpoints'

const ALL_COMPETITIONS = competitions.map(({ id }) => id)

const FILTER_LABEL: Record<TodayFilter, MessageKey> = {
  all: 'allOption',
  live: 'live',
  finished: 'wcStateFinished',
  favorites: 'favorites',
}

export default function TodayPage() {
  const { t } = useLocale()
  const [params] = useSearchParams()
  const now = useNow()
  const today = requestedDay('', now)
  const day = requestedDay(params.toString(), now)
  const [filter, setFilter] = useUrlState('filter', TODAY_FILTERS, 'all')

  const board = useDayBoard(ALL_COMPETITIONS, day, { withPreviousDay: day === today && isAfterMidnight(now) })
  const { teams, matches: followedMatches } = useFavorites()
  const followed = useMemo(
    () => ({ teams: new Set(teams.map((team) => team.id)), matches: new Set(followedMatches.map((match) => match.id)) }),
    [teams, followedMatches],
  )
  const shown = useMemo(() => filterMatches(board.matches, filter, followed), [board.matches, filter, followed])
  const groups = useMemo(() => groupDay(shown, followed), [shown, followed])
  const liveCount = filterMatches(board.matches, 'live', followed).length
  // Any followed club may play in a cup that failed.
  const followedMissing = [...teams, ...followedMatches].some((entry) => board.failed.includes(entry.leagueId)) || (teams.length > 0 && board.failed.some(isCupId))
  const heading = useKeepFocus(params.toString(), followedMatches)

  const newGoals = useNewGoals(board)
  const announcement = board.matches
    .filter((match) => newGoals.has(match.id))
    .map((match) =>
      t('scoreUpdate', { home: match.homeTeam.name, away: match.awayTeam.name, homeScore: match.homeScore ?? 0, awayScore: match.awayScore ?? 0 }),
    )
    .join('. ')

  const nameKey = dayNameKey(day, today)
  const fullDate = formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const hasMatches = board.matches.length > 0

  return (
    <PageWrapper>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h1
              ref={heading}
              tabIndex={-1}
              className="rounded-sm text-2xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {nameKey ? t(nameKey) : fullDate}
            </h1>
            {nameKey ? <p className="text-sm text-muted-foreground">{fullDate}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            {nameKey ? null : (
              <Button asChild variant="outline" className="h-11">
                <Link to={{ search: searchForDay(params, today, today) }} preventScrollReset>
                  {t('backToToday')}
                </Link>
              </Button>
            )}
            <DayPicker day={day} today={today} />
          </div>
        </div>
        <DateStrip day={day} today={today} />
        <WelcomeClubPicker />

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {hasMatches || board.isPending ? (
            <div role="group" aria-label={t('filterMatches')} className="flex min-w-0 max-w-full gap-1 overflow-x-auto [scrollbar-width:none] sm:gap-1.5 [&::-webkit-scrollbar]:hidden">
              {TODAY_FILTERS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFilter(option)}
                  aria-pressed={filter === option}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-1.5 sm:px-3',
                    filter === option
                      ? 'border-primary/50 bg-primary/12 text-foreground'
                      : 'border-border/60 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(FILTER_LABEL[option])}
                  {/* No "0" before anything has loaded. */}
                  {hasMatches ? (
                    <span className="text-xs tabular-nums text-muted-foreground">{filterMatches(board.matches, option, followed).length}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
          <Freshness
            fetchedAt={board.fetchedAt}
            servedStale={board.servedStale}
            liveLabel={liveCount ? t('liveCount', { count: liveCount }) : undefined}
            source="ESPN"
            isFetching={board.isFetching}
            onRefresh={board.refetch}
          />
        </div>

        <FailedLeagues leagueIds={board.failed} onRetry={board.refetch} />

        {shown.length ? <DayGroups groups={groups} newGoals={newGoals} /> : null}
        {board.isPending ? (
          <>
            <p role="status" className="sr-only">
              {t('loadingMatches')}
            </p>
            <MatchListSkeleton rows={shown.length ? 2 : 6} />
          </>
        ) : shown.length ? null : hasMatches && filter !== 'all' ? (
          <EmptyFilter
            filter={filter}
            matches={board.matches}
            followsAny={teams.length + followedMatches.length > 0}
            followedMissing={followedMissing}
            incomplete={board.failed.length > 0}
            onShowAll={() => setFilter('all')}
          />
        ) : board.failed.length === ALL_COMPETITIONS.length ? (
          <EmptyState icon={AlertCircle} headingAs="h2" title={t('matchesLoadFailed')} description={t('loadFailedDescription')} />
        ) : (
          <EmptyDay leagueIds={ALL_COMPETITIONS} reported={board.failed} day={day} today={today} now={now} />
        )}
      </div>
    </PageWrapper>
  )
}
