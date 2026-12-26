import { useMemo, type ReactNode } from 'react'

import { useParams } from 'react-router-dom'

import { useEntityTitle } from '@/app/documentMeta'
import { CupTable } from '@/components/cup/CupTable'
import { LeagueTable } from '@/components/league/LeagueTable'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { FormGuide, Meetings, TableImpact } from '@/components/match/MatchContext'
import { MatchHeader } from '@/components/match/MatchHeader'
import { MatchLineups } from '@/components/match/MatchLineups'
import { MatchStatistics } from '@/components/match/MatchStatistics'
import { MatchTimeline } from '@/components/match/MatchTimeline'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState, NotFoundState } from '@/components/shared/StatusStates'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useLocale } from '@/contexts/LocaleContext'
import { useCupTable } from '@/hooks/queries/cups'
import { useMatchCenter, type MatchCenter } from '@/hooks/queries/match'
import { useUrlState } from '@/hooks/useUrlState'
import type { MessageKey } from '@/i18n/de'
import { isCompetitionId, isCupId } from '@/lib/competitions'
import { matchPath } from '@/lib/matchPath'
import { tableImpact } from '@/lib/tableImpact'
import type { CompetitionId, CupId, Match, MatchDetails } from '@/services/types'

const TABS = ['course', 'lineups', 'stats', 'table'] as const
type Tab = (typeof TABS)[number]

function SectionSkeleton() {
  const { t } = useLocale()
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-40 rounded-lg" />
      <Skeleton className="h-40 rounded-lg" />
    </div>
  )
}

/** Shows a part of the page once the details are there; the head works without them. */
function WithDetails({ center, children }: { center: MatchCenter; children: (details: MatchDetails) => ReactNode }) {
  const { t } = useLocale()
  if (center.details) return children(center.details)
  if (center.notFound) return <EmptyState headingAs="h2" title={t('noMatchDetails')} description={t('noMatchDetailsHint')} />
  if (center.isError) return <ErrorState title={t('matchDetailsFailed')} onRetry={center.refetch} />
  return <SectionSkeleton />
}

const CALLED_OFF_HINT: Record<NonNullable<Match['calledOff']>, MessageKey> = {
  postponed: 'postponedHint',
  cancelled: 'cancelledHint',
  abandoned: 'abandonedHint',
}

/** Course and what it did to the table, or before kick-off form and earlier matches. */
function Course({ match, center }: { match: Match; center: MatchCenter }) {
  const { t } = useLocale()
  const { table } = center
  const impact = useMemo(() => tableImpact(table.official, table.matches, match), [table.official, table.matches, match])
  const started = match.status === 'LIVE' || match.status === 'FINISHED'
  const inSeason = (id: string) => {
    const found = table.matches?.find((other) => other.id === id)
    return found && matchPath(found)
  }
  const meetings = (details: MatchDetails) => <Meetings match={match} meetings={details.meetings} inSeason={inSeason} />
  const form = table.official.length ? <FormGuide match={match} standings={table.official} /> : null

  if (!started) {
    return (
      <div className="space-y-4">
        {match.status === 'POSTPONED' ? (
          <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning-fg">
            {t(CALLED_OFF_HINT[match.calledOff ?? 'postponed'])}
          </p>
        ) : null}
        {/* An abandoned match has a course too. */}
        {center.details?.timeline.length ? <MatchTimeline match={match} timeline={center.details.timeline} /> : null}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {form}
          <WithDetails center={center}>{meetings}</WithDetails>
        </div>
      </div>
    )
  }
  return (
    <WithDetails center={center}>
      {(details) => (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <MatchTimeline match={match} timeline={details.timeline} />
          <div className="grid gap-4">
            {impact ? <TableImpact match={match} impact={impact} /> : null}
            {meetings(details)}
          </div>
        </div>
      )}
    </WithDetails>
  )
}

function MatchTable({ match, center: { table } }: { match: Match; center: MatchCenter }) {
  const { t } = useLocale()
  const marked = useMemo(() => new Set([match.homeTeam.id, match.awayTeam.id]), [match.homeTeam.id, match.awayTeam.id])
  if (table.summary.isError && !table.official.length) return <ErrorState title={t('couldNotLoadLeague')} onRetry={() => void table.summary.refetch()} />
  if (table.summary.isPending) return <SectionSkeleton />
  return <LeagueTable standings={table.live?.standings ?? table.official} live={table.live} mismatches={table.live ? undefined : table.mismatches} marked={marked} />
}

function CupMatchTable({ match, cupId }: { match: Match; cupId: CupId }) {
  const { t } = useLocale()
  const { standings, isError, refetch } = useCupTable(cupId)
  const marked = useMemo(() => new Set([match.homeTeam.id, match.awayTeam.id]), [match.homeTeam.id, match.awayTeam.id])
  if (standings) return <CupTable standings={standings} title={t('leaguePhase')} marked={marked} />
  return isError ? <ErrorState title={t('cupUnavailable')} onRetry={() => void refetch()} /> : <SectionSkeleton />
}

function MatchPage({ leagueId, matchId }: { leagueId: CompetitionId; matchId: string }) {
  const { t } = useLocale()
  const center = useMatchCenter(leagueId, matchId)
  const { match } = center
  const [tab, setTab] = useUrlState<Tab>('tab', TABS, 'course')
  useEntityTitle(match ? `${match.homeTeam.name} – ${match.awayTeam.name}` : undefined)

  if (!match) {
    // The season list may still know a match whose details failed.
    if (center.isPending) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-80 rounded-xl" />
          <SectionSkeleton />
        </div>
      )
    }
    if (center.notFound) return <NotFoundState title={t('matchNotFound')} description={t('matchNotFoundHint')} backTo={`/${leagueId}`} backLabel={t(isCupId(leagueId) ? 'backToCup' : 'backToLeague')} />
    return <ErrorState title={t('matchDetailsFailed')} onRetry={center.refetch} />
  }

  const started = match.status === 'LIVE' || match.status === 'FINISHED'
  const tabs: Array<[Tab, MessageKey]> = [
    ['course', started ? 'courseHeading' : 'tabPreview'],
    ['lineups', 'tabLineups'],
    ['stats', 'tabStatistics'],
    ['table', isCupId(leagueId) ? 'leaguePhase' : 'tabTable'],
  ]
  return (
    <div className="space-y-4">
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {center.newGoal
          ? t('scoreUpdate', { home: match.homeTeam.name, away: match.awayTeam.name, homeScore: match.homeScore ?? 0, awayScore: match.awayScore ?? 0 })
          : null}
      </p>
      <MatchHeader match={match} center={center} />
      <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
        <TabsList aria-label={t('matchCenter')} className="flex h-auto w-full sm:inline-flex sm:w-auto">
          {tabs.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="min-h-11 flex-1 px-1.5 sm:px-4">
              {t(label)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="course">
          <Course match={match} center={center} />
        </TabsContent>
        <TabsContent value="lineups">
          <WithDetails center={center}>{(details) => <MatchLineups match={match} details={details} />}</WithDetails>
        </TabsContent>
        <TabsContent value="stats">
          <WithDetails center={center}>{(details) => <MatchStatistics match={match} stats={details.stats} />}</WithDetails>
        </TabsContent>
        <TabsContent value="table">
          {isCupId(leagueId) ? <CupMatchTable match={match} cupId={leagueId} /> : <MatchTable match={match} center={center} />}
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default function MatchDetail() {
  const { leagueId, matchId } = useParams()
  return (
    <PageWrapper>
      {isCompetitionId(leagueId) && matchId ? <MatchPage key={`${leagueId}/${matchId}`} leagueId={leagueId} matchId={matchId} /> : <NotFoundState />}
    </PageWrapper>
  )
}
