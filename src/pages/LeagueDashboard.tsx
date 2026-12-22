import { type ReactNode, useMemo, useRef } from 'react'

import { useQueryClient } from '@tanstack/react-query'

import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Flame,
  Shield,
  Sparkles,
  Star,
  Target,
  Zap,
} from 'lucide-react'

import { FormTableCard } from '@/components/league/FormTableCard'
import { LeagueSwitcher } from '@/components/league/LeagueSwitcher'
import { LeagueTable, type TableView } from '@/components/league/LeagueTable'
import { MatchOfTheDay } from '@/components/league/MatchOfTheDay'
import { MatchweekCard } from '@/components/league/MatchweekCard'
import { TeamStatsCard } from '@/components/league/TeamStatsCard'
import { TopAssistsCard } from '@/components/league/TopAssistsCard'
import { TopScorersCard } from '@/components/league/TopScorersCard'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { AssetImage } from '@/components/shared/AssetImage'
import { EmptyState } from '@/components/shared/EmptyState'
import { Freshness } from '@/components/shared/Freshness'
import { ErrorState, NotFoundState } from '@/components/shared/StatusStates'
import { LeagueDashboardSkeleton } from '@/components/shared/LeagueDashboardSkeleton'
import { StaggerGrid, StaggerGridItem } from '@/components/shared/StaggerGrid'
import { Badge } from '@/components/ui/badge'
import { useLocale } from '@/contexts/LocaleContext'
import { useDataSource } from '@/contexts/DataSourceContext'
import { refreshLeague, useLeagueTable } from '@/hooks/queries/football'
import { useTodayScores } from '@/hooks/queries/scores'
import { useSwipe } from '@/hooks/useSwipe'
import { useUrlState } from '@/hooks/useUrlState'
import { getPlayerPhotoSources } from '@/lib/assetSources'
import { getLeague, isLeagueId, leagueCountryKey, leagues } from '@/lib/leagues'
import { cn } from '@/lib/utils'
import { createLeagueLogo, createPlayerAvatar, initialsFromName } from '@/lib/visualAssets'
import { currentMatchweekIndex, groupMatchweeks } from '@/lib/matchweeks'
import type { LeagueId, Standing } from '@/services/types'

const TABLE_VIEWS = ['live', 'official'] as const satisfies readonly TableView[]

function getFormPoints(standing: Standing) {
  return standing.form.reduce((total, item) => {
    if (item.result === 'W') {
      return total + 3
    }

    if (item.result === 'D') {
      return total + 1
    }

    return total
  }, 0)
}

const statTone = {
  primary: { icon: 'bg-primary/12 text-primary', text: 'text-primary' },
  warning: { icon: 'bg-warning/12 text-warning-fg', text: 'text-warning-fg' },
  info: { icon: 'bg-info/12 text-info-fg', text: 'text-info-fg' },
  success: { icon: 'bg-success/12 text-success-fg', text: 'text-success-fg' },
} as const

function SummaryStat({
  label,
  team,
  stat,
  icon,
  tone,
}: {
  label: string
  team: string
  stat: string
  icon: ReactNode
  tone: keyof typeof statTone
}) {
  return (
    <div className="surface-soft min-w-0 rounded-lg p-3">
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-sm [&_svg]:h-3.5 [&_svg]:w-3.5', statTone[tone].icon)}>
          {icon}
        </span>
        <p className="truncate text-2xs uppercase tracking-eyebrow text-muted-foreground">{label}</p>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold leading-tight">{team}</p>
        <p className={cn('shrink-0 font-mono text-lg font-bold leading-none tabular-nums', statTone[tone].text)}>{stat}</p>
      </div>
    </div>
  )
}

export default function LeagueDashboard() {
  const { leagueId } = useParams()
  return <PageWrapper>{isLeagueId(leagueId) ? <LeaguePage leagueId={leagueId} /> : <NotFoundState />}</PageWrapper>
}

/** Switcher and swipe stay available while a league loads or fails. */
function LeaguePage({ leagueId }: { leagueId: LeagueId }) {
  const navigate = useNavigate()
  const pageRef = useRef<HTMLDivElement>(null)
  useSwipe(pageRef, (step) => {
    const next = leagues[leagues.findIndex((league) => league.id === leagueId) + step]
    if (next) navigate(`/${next.id}`)
  })
  return (
    <div ref={pageRef} className="space-y-4">
      <LeagueSwitcher activeId={leagueId} />
      <LeagueContent leagueId={leagueId} />
    </div>
  )
}

function LeagueContent({ leagueId }: { leagueId: LeagueId }) {
  const { t } = useLocale()
  const { season } = useDataSource()
  const queryClient = useQueryClient()
  // Season results load after the table and only enrich it with the form
  // column, so they never delay the first paint.
  const { summary, matches: seasonMatches, official, live, mismatches } = useLeagueTable(leagueId)
  const { data, isPending, isFetching, error, refetch } = summary
  const { data: scores } = useTodayScores(leagueId)
  const [view, setView] = useUrlState<TableView>('table', TABLE_VIEWS, 'live')
  const shownLive = view === 'live' ? live : null
  // The official matchday once its numbers are in; the table-based estimate until then.
  const officialMatchday = useMemo(() => {
    const weeks = groupMatchweeks(seasonMatches ?? [])
    return weeks[currentMatchweekIndex(weeks)]?.matchday
  }, [seasonMatches])
  const league = data?.league ?? getLeague(leagueId)

  if (error && !data) {
    return <ErrorState title={t('couldNotLoadLeague')} description={error.message} onRetry={() => void refetch()} />
  }

  if (isPending) {
    return <LeagueDashboardSkeleton league={league} />
  }

  if (!data) {
    return (
      <EmptyState
        title={t('noLeagueData')}
        description={t('noLeagueDataDescription')}
      />
    )
  }

  const standings = shownLive?.standings ?? official
  const topScorers = data.topScorers ?? []
  const topAssists = data.topAssists ?? []
  // The same object every other view shows, with today's score.
  const featuredId = data.recentMatches[0]?.id
  const featuredMatch = seasonMatches?.find((match) => match.id === featuredId) ?? data.recentMatches[0]
  const runningCount = scores?.matches.filter((match) => match.status === 'LIVE').length ?? 0
  const leadersUnavailable = Boolean(data.unavailable?.includes('leaders'))
  const matchday = officialMatchday ?? data.season.currentMatchday
  const leader = standings[0]
  const topAttack = standings.length > 0
    ? [...standings].sort((left, right) => right.goalsFor - left.goalsFor)[0]
    : undefined
  const topDefense = standings.length > 0
    ? [...standings].sort((left, right) => left.goalsAgainst - right.goalsAgainst)[0]
    : undefined
  const formLeader = standings.length > 0
    ? [...standings].sort((left, right) => getFormPoints(right) - getFormPoints(left))[0]
    : undefined
  const playmaker = topAssists[0]
  const scorer = topScorers[0]
  const spotlightPlayer = scorer?.player ?? playmaker?.player
  const spotlightTeamLabel = scorer?.player.id === spotlightPlayer?.id
    ? scorer?.team.shortName
    : playmaker?.team.shortName

  return (
    <StaggerGrid className="space-y-4">
      <StaggerGridItem as="section"
        className="stat-card app-grid-lines overflow-hidden rounded-xl p-4 shadow-fg-2 sm:p-5"
        style={{
          backgroundImage: `radial-gradient(circle at top right, ${league.color}18, transparent 26%)`,
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <AssetImage
              src={league.logo}
              fallbackSrc={createLeagueLogo(league.abbreviation, league.color, league.name)}
              alt={`${league.name} logo`}
              width={56}
              height={56}
              priority
              className="h-14 w-14 rounded-lg bg-white/90 object-contain p-2 ring-1 ring-border"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{t(leagueCountryKey[league.id])}</Badge>
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{league.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('tableFirstSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge>{data.season.label}</Badge>
            {typeof matchday === 'number' ? (
              <Badge variant="outline">{t('matchday')} {matchday}</Badge>
            ) : null}
            <Freshness
              fetchedAt={runningCount && shownLive ? scores?.fetchedAt : data.lastUpdated}
              servedStale={runningCount && shownLive ? scores?.servedStale : data.servedStale}
              liveLabel={runningCount ? t('liveCount', { count: runningCount }) : undefined}
              source={data.source}
              isFetching={isFetching}
              onRefresh={() => void refreshLeague(queryClient, leagueId, season)}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
          <SummaryStat
            label={t('leader')}
            team={leader ? leader.team.shortName : t('noStandings')}
            stat={leader ? `${leader.points} ${t('pointsShort')}` : '-'}
            icon={<Star className="h-4 w-4" />}
            tone="primary"
          />
          <SummaryStat
            label={t('bestAttack')}
            team={topAttack ? topAttack.team.shortName : t('noScoringData')}
            stat={topAttack ? String(topAttack.goalsFor) : '-'}
            icon={<Target className="h-4 w-4" />}
            tone="warning"
          />
          <SummaryStat
            label={t('bestDefense')}
            team={topDefense ? topDefense.team.shortName : t('noDefendingData')}
            stat={topDefense ? String(topDefense.goalsAgainst) : '-'}
            icon={<Shield className="h-4 w-4" />}
            tone="info"
          />
          <SummaryStat
            label={t('formMonster')}
            team={formLeader ? formLeader.team.shortName : t('waitingTrendData')}
            stat={formLeader ? `${getFormPoints(formLeader)}/15` : '-'}
            icon={<Flame className="h-4 w-4" />}
            tone="success"
          />
        </div>
      </StaggerGridItem>

      <StaggerGridItem as="section" className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <LeagueTable
          standings={standings}
          live={shownLive}
          view={live ? view : undefined}
          onViewChange={setView}
          mismatches={shownLive ? undefined : mismatches}
        />

        <aside className="grid gap-3 self-start">
          <div className="stat-card overflow-hidden p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">
                  {t('spotlightPlayer')}
                </p>
                <h2 className="mt-1 truncate text-base font-semibold tracking-tight">
                  {spotlightPlayer ? spotlightPlayer.name : t('noFeaturedPlayer')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {spotlightTeamLabel ?? league.abbreviation}
                </p>
              </div>
              {spotlightPlayer ? (
                <AssetImage
                  src={spotlightPlayer.photo}
                  fallbackSrc={[
                    ...getPlayerPhotoSources(spotlightPlayer),
                    createPlayerAvatar(initialsFromName(spotlightPlayer.name), league.color),
                  ]}
                  alt=""
                  className="h-20 w-20 rounded-lg object-cover ring-1 ring-border"
                  loading="lazy"
                />
              ) : (
                <Star className="h-5 w-5 text-amber-400" />
              )}
            </div>
            {spotlightPlayer ? (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="surface-soft rounded-lg px-2 py-2">
                    <p className="font-mono text-lg font-bold">{spotlightPlayer.appearances}</p>
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('games')}</p>
                  </div>
                  <div className="surface-soft rounded-lg px-2 py-2">
                    <p className="font-mono text-lg font-bold">{spotlightPlayer.goals}</p>
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('goals')}</p>
                  </div>
                  <div className="surface-soft rounded-lg px-2 py-2">
                    <p className="font-mono text-lg font-bold">{spotlightPlayer.assists}</p>
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('assists')}</p>
                  </div>
                </div>
                <Link
                  to={`/${spotlightPlayer.leagueId}/player/${spotlightPlayer.id}`}
                  className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-foreground hover:text-primary"
                >
                  {t('openDetails')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                {t('featuredPlayerHint')}
              </p>
            )}
          </div>

          <TopScorersCard title={t('topScorers')} items={topScorers} compact unavailable={leadersUnavailable} />
          <TopAssistsCard items={topAssists} compact unavailable={leadersUnavailable} />
          <MatchOfTheDay match={featuredMatch} />
        </aside>
      </StaggerGridItem>

      <StaggerGridItem>
        <MatchweekCard matches={seasonMatches} />
      </StaggerGridItem>

      <StaggerGridItem className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
        <FormTableCard standings={standings} />
        <TeamStatsCard standings={standings} />
      </StaggerGridItem>

      <StaggerGridItem className="grid gap-2 sm:grid-cols-3">
        <Link to="/teams" className="interactive-card surface-soft rounded-md px-3 py-2.5 hover:border-border/70 hover:bg-background/60">
          <span className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('explore')}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{t('teamsExplorer')}</span>
            <Sparkles className="h-4 w-4 text-sky-400" />
          </div>
        </Link>
        <Link to="/players" className="interactive-card surface-soft rounded-md px-3 py-2.5 hover:border-border/70 hover:bg-background/60">
          <span className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('explore')}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{t('playersExplorer')}</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
        </Link>
        <Link to="/compare" className="interactive-card surface-soft rounded-md px-3 py-2.5 hover:border-border/70 hover:bg-background/60">
          <span className="text-2xs uppercase tracking-eyebrow text-muted-foreground">{t('teamMatchups')}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{t('playerMatchups')}</span>
            <ArrowRight className="h-4 w-4 text-violet-400" />
          </div>
        </Link>
      </StaggerGridItem>
    </StaggerGrid>
  )
}
