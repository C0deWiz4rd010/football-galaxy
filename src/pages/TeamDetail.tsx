import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Shield, Sparkles, Star, Zap } from 'lucide-react'
import { TeamMatchGoalsChart, TeamPointsTrendChart, TeamProfileRadar } from '@/components/team/TeamCharts'
import { NextMatchCard } from '@/components/team/NextMatchCard'
import { PositionHistory } from '@/components/team/PositionHistory'
import { ResultsTimeline } from '@/components/team/ResultsTimeline'
import { SeasonComparison } from '@/components/team/SeasonComparison'
import { SquadTable } from '@/components/team/SquadTable'
import { VenueRecord } from '@/components/team/VenueRecord'
import { ClubCupCard } from '@/components/cup/ClubCupCard'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { AssetImage } from '@/components/shared/AssetImage'
import { BackButton } from '@/components/shared/BackButton'
import { MetricTile } from '@/components/shared/MetricTile'
import { DetailSkeleton } from '@/components/shared/DetailSkeleton'
import { Freshness } from '@/components/shared/Freshness'
import { ErrorState, NotFoundState } from '@/components/shared/StatusStates'
import { StaggerGrid, StaggerGridItem } from '@/components/shared/StaggerGrid'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { useUrlState } from '@/hooks/useUrlState'
import { useClubCup } from '@/hooks/queries/cups'
import { useLeagueTable, useRefreshLeagues, useSquad, useTeam, useTeamMatches } from '@/hooks/queries/football'
import { isNotFoundError } from '@/services/errors'
import { formFromMatches } from '@/services/footballData'
import { FormDots } from '@/components/shared/FormDots'
import { CompareButton } from '@/components/player/CompareButton'
import { getCrestSources, getPlayerPhotoSources } from '@/lib/assetSources'
import { splitMatches } from '@/lib/matches'
import { formatNumber } from '@/lib/utils'
import { positionLabelKey } from '@/lib/positions'
import { createPlayerAvatar, createTeamCrest, FALLBACK_TEAM_COLORS, initialsFromName } from '@/lib/visualAssets'
import { isLeagueId } from '@/lib/leagues'
import { useEntityTitle } from '@/app/documentMeta'

const TABS = ['overview', 'squad', 'results', 'statistics', 'form'] as const
type Tab = (typeof TABS)[number]

export default function TeamDetail() {
  const { locale, t } = useLocale()
  const params = useParams()
  const leagueId = isLeagueId(params.leagueId) ? params.leagueId : undefined
  const teamId = params.teamId
  const enabled = Boolean(leagueId && teamId)
  const { data: team, isPending, error, refetch } = useTeam(leagueId, teamId)
  useEntityTitle(team?.name)
  const notFound = isNotFoundError(error)
  const { data: squad } = useSquad(leagueId, teamId)
  const { data: matches, isError, refetch: refetchMatches } = useTeamMatches(leagueId, teamId)
  const scheduleMissing = isError && !matches
  const european = useClubCup(teamId)
  // The same table as on the league page, running matches included. Every club
  // has its form there, so the radar's form axis compares like with like.
  const { summary, matches: leagueMatches, official, live } = useLeagueTable(leagueId)
  const standingsWithForm = live?.standings ?? official
  const refresh = useRefreshLeagues(useMemo(() => (leagueId ? [leagueId] : []), [leagueId]))
  const favorites = useFavorites()
  const [tab, setTab] = useUrlState<Tab>('tab', TABS, 'overview')
  const { upcoming, results, calledOff } = useMemo(() => splitMatches(matches ?? []), [matches])
  // Nothing before the league schedule is there: a cup match alone could be the wrong "next".
  const next = useMemo(() => (matches ? splitMatches([...matches, ...(european.matches ?? [])]).upcoming[0] : undefined), [european.matches, matches])

  if (!enabled || notFound) {
    return (
      <PageWrapper>
        <NotFoundState
          title={t('teamNotFound')}
          description={t('teamNotFoundDescription')}
          backTo={leagueId ? `/${leagueId}` : '/'}
          backLabel={t(leagueId ? 'backToLeague' : 'goHome')}
        />
      </PageWrapper>
    )
  }

  if (error && !team) {
    return (
      <PageWrapper>
        <ErrorState onRetry={() => void refetch()} />
      </PageWrapper>
    )
  }

  if (isPending || !team) {
    return (
      <PageWrapper>
        <DetailSkeleton kind="team" backTo={`/${leagueId}`} />
      </PageWrapper>
    )
  }

  const players = squad?.players ?? []
  const standing = standingsWithForm.find((item) => item.team.id === team.id)
  const recentForm = formFromMatches(matches ?? [], team.id)
  const ages = players.map((player) => player.age).filter((age): age is number => typeof age === 'number')
  const averageAge = ages.length > 0 ? formatNumber(ages.reduce((sum, age) => sum + age, 0) / ages.length, 1) : '-'
  // Most goals and assists; nobody while the season has none.
  const topPlayer = players
    .filter((player) => player.stats.goals + player.stats.assists > 0)
    .sort((a, b) => b.stats.goals + b.stats.assists - (a.stats.goals + a.stats.assists) || b.stats.goals - a.stats.goals)[0]

  return (
    <PageWrapper>
      <StaggerGrid className="space-y-4">
        <StaggerGridItem as="section"
          className="stat-card relative overflow-hidden rounded-xl p-5 text-white shadow-fg-4 sm:p-6"
          style={{
            background: `linear-gradient(135deg, ${team.primaryColor ?? FALLBACK_TEAM_COLORS.primary}, ${team.secondaryColor ?? '#0f172a'})`,
          }}
        >
          {/* Scrim: keeps white text readable on any club colours (white kits included). */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-black/35 via-black/40 to-black/55" />
          <BackButton variant="icon" onMedia fallbackTo={`/${team.leagueId}`} className="relative mb-3" />
          <div className="relative grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.72fr)]">
            <div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <AssetImage
                  src={team.crest}
                  fallbackSrc={[
                    ...getCrestSources(team),
                    createTeamCrest(
                      team.shortName,
                      team.primaryColor,
                      team.secondaryColor,
                      0,
                    ),
                  ]}
                  alt=""
                  width={80}
                  height={80}
                  priority
                  className="h-20 w-20 rounded-lg object-contain ring-1 ring-white/20"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="border-white/20 bg-white/12 text-white">{team.shortName}</Badge>
                    <Badge className="border-white/20 bg-black/15 text-white">{t('clubView')}</Badge>
                  </div>
                  <h1 className="mt-2 text-2xl font-semibold tracking-tight">{team.name}</h1>
                  <p className="mt-1 text-sm text-white/80">
                    {[
                      team.manager ? (
                        <Link key="coach" to={`/${team.leagueId}/team/${team.id}/coach`} className="font-medium text-white hover:text-white/80">
                          {team.manager}
                        </Link>
                      ) : null,
                      team.stadium ? <span key="stadium">{team.stadium}</span> : null,
                      team.capacity ? <span key="capacity">{team.capacity.toLocaleString(locale)} {t('seats')}</span> : null,
                    ]
                      .filter(Boolean)
                      .flatMap((item, index) => (index ? [<span key={`sep-${index}`} aria-hidden> · </span>, item] : [item]))}
                  </p>
                </div>
                <div className="fg-press flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className="h-11"
                    aria-pressed={favorites.isTeamFavorite(team.id)}
                    onClick={() => favorites.toggleTeam({ id: team.id, leagueId: team.leagueId, name: team.name, image: team.crest })}
                  >
                    <Star className={favorites.isTeamFavorite(team.id) ? 'h-4 w-4 fill-current text-warning-fg' : 'h-4 w-4'} aria-hidden />
                    {t('follow')}
                  </Button>
                  <CompareButton to={`/compare?mode=teams&t1=${team.id}&tl1=${team.leagueId}`} />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
                <MetricTile
                  onMedia
                  label={t('leaguePosition')}
                  value={standing ? `#${standing.position}` : '-'}
                  helper={standing ? t('pointsLabel', { count: standing.points }) : t('noTableContext')}
                />
                <MetricTile
                  onMedia
                  label={t('squadSize')}
                  value={String(players.length)}
                  helper={t('averageAgeLabel', { age: averageAge })}
                />
                <MetricTile
                  onMedia
                  label={t('goalsPerGame')}
                  value={standing && standing.played > 0 ? formatNumber(standing.goalsFor / standing.played, 2) : '-'}
                  helper={
                    standing && standing.played > 0
                      ? t('pointsPerGameLabel', { value: formatNumber(standing.points / standing.played, 2) })
                      : t('waitingForData')
                  }
                />
                <MetricTile
                  onMedia
                  label={t('goalDifference')}
                  value={standing ? `${standing.goalDifference > 0 ? '+' : ''}${standing.goalDifference}`.replace('-', '−') : '-'}
                  helper={standing ? t('goalsForAgainst', { forCount: standing.goalsFor, against: standing.goalsAgainst }) : t('waitingForData')}
                />
              </div>
            </div>

            <section className="rounded-lg border border-white/12 bg-black/18 p-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">{t('teamSpotlight')}</h2>
                <Sparkles className="h-5 w-5 text-white/60" />
              </div>
              {topPlayer ? (
                <div className="mt-3 space-y-3">
                  <Link
                    to={`/${topPlayer.leagueId}/player/${topPlayer.id}`}
                    className="flex items-center gap-3 hover:text-white/80"
                  >
                    <AssetImage
                      src={topPlayer.photo}
                      fallbackSrc={[
                        ...getPlayerPhotoSources(topPlayer),
                        createPlayerAvatar(initialsFromName(topPlayer.name), team.primaryColor),
                      ]}
                      alt=""
                      className="h-14 w-14 rounded-lg object-cover ring-1 ring-white/15"
                      loading="lazy"
                    />
                    <div>
                      <p className="text-base font-semibold">{topPlayer.name}</p>
                      <p className="text-sm text-white/75">{t(positionLabelKey[topPlayer.position])}</p>
                    </div>
                  </Link>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-md border border-white/10 bg-white/6 p-2.5">
                      <p className="text-2xs uppercase tracking-eyebrow text-white/60">{t('goals')}</p>
                      <p className="mt-1 text-xl font-semibold">{topPlayer.stats.goals}</p>
                    </div>
                    <div className="rounded-md border border-white/10 bg-white/6 p-2.5">
                      <p className="text-2xs uppercase tracking-eyebrow text-white/60">{t('assists')}</p>
                      <p className="mt-1 text-xl font-semibold">{topPlayer.stats.assists}</p>
                    </div>
                    <div className="rounded-md border border-white/10 bg-white/6 p-2.5">
                      <p className="text-2xs uppercase tracking-eyebrow text-white/60">{t('appearances')}</p>
                      <p className="mt-1 text-xl font-semibold">{topPlayer.stats.appearances}</p>
                    </div>
                  </div>
                  <Link
                    to={`/${topPlayer.leagueId}/player/${topPlayer.id}`}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-white hover:text-white/80"
                  >
                    {t('openPlayerProfile')}
                    <Zap className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <p className="mt-2 text-sm text-white/75">{t('noStandoutYet')}</p>
              )}
            </section>
          </div>
        </StaggerGridItem>

        <StaggerGridItem>
        <Freshness
          fetchedAt={summary.data?.lastUpdated}
          servedStale={summary.data?.servedStale}
          source={summary.data?.source}
          isFetching={summary.isFetching}
          onRefresh={refresh}
          className="mb-3"
        />
        <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
          <TabsList className="flex w-full sm:inline-flex sm:w-auto">
            {([['overview', 'tabOverview'], ['squad', 'tabSquad'], ['results', 'tabResults'], ['statistics', 'tabStatistics'], ['form', 'tabForm']] as const).map(([value, labelKey]) => (
              <TabsTrigger key={value} value={value} className="flex-1 px-1.5 text-[0.8125rem] sm:px-4 sm:text-sm">{t(labelKey)}</TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.9fr)]">
            <div className="grid content-start gap-4">
              <NextMatchCard match={next} standings={standingsWithForm} isPending={!matches} onRetry={scheduleMissing ? () => void refetchMatches() : undefined} />
              <section className="stat-card" aria-labelledby="club-facts-heading">
                <h2 id="club-facts-heading" className="text-lg font-semibold tracking-tight">{t('atAGlance')}</h2>
                <dl className="mt-1 divide-y divide-border/50 text-sm">
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t('manager')}</dt>
                    <dd className="font-medium">
                      {team.manager ? (
                        <Link to={`/${team.leagueId}/team/${team.id}/coach`} className="inline-flex min-h-11 items-center hover:text-primary">
                          {team.manager}
                        </Link>
                      ) : (
                        t('notAvailable')
                      )}
                    </dd>
                  </div>
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t('homeGround')}</dt>
                    <dd className="text-right font-medium">{team.stadium ?? t('notAvailable')}</dd>
                  </div>
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t('formLastFive')}</dt>
                    <dd>{recentForm.length ? <FormDots form={recentForm} leagueId={team.leagueId} /> : t(matches ? 'noTrendYet' : scheduleMissing ? 'notLoaded' : 'loading')}</dd>
                  </div>
                </dl>
              </section>
            </div>

            <section className="stat-card">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">{t('recentForm')}</p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight">{t('goalsPerMatchTitle')}</h2>
                </div>
                <Shield className="h-5 w-5 text-muted-foreground" />
              </div>
              {matches ? (
                <TeamMatchGoalsChart matches={matches} team={team} limit={6} />
              ) : scheduleMissing ? (
                <p className="text-sm text-warning-fg">{t('playerLogFailed')}</p>
              ) : (
                <Skeleton className="h-56" />
              )}
            </section>
            <div className="empty:hidden lg:col-span-2">
              <ClubCupCard european={european} />
            </div>
          </TabsContent>

          <TabsContent value="squad" className="stat-card">
            <SquadTable players={players} />
          </TabsContent>

          {scheduleMissing && ['results', 'statistics', 'form'].includes(tab) ? (
            <TabsContent value={tab}>
              <ErrorState onRetry={() => void refetchMatches()} />
            </TabsContent>
          ) : (
          <>
          <TabsContent value="results" className="grid items-start gap-4 lg:grid-cols-2">
            <div className="empty:hidden lg:order-last lg:col-span-2">
              <ClubCupCard european={european} />
            </div>
            <section className="stat-card" aria-labelledby="team-next-heading">
              <h2 id="team-next-heading" className="mb-4 text-lg font-semibold tracking-tight">{t('nextMatches')}</h2>
              <ResultsTimeline matches={[...upcoming.slice(0, 8), ...calledOff]} team={team} />
            </section>
            <section className="stat-card" aria-labelledby="team-results-heading">
              <h2 id="team-results-heading" className="mb-4 text-lg font-semibold tracking-tight">{t('tabResults')}</h2>
              <ResultsTimeline matches={results} team={team} />
            </section>
          </TabsContent>

          <TabsContent value="statistics" className="grid items-start gap-4 lg:grid-cols-2">
            <VenueRecord teamId={team.id} matches={leagueMatches} standings={standingsWithForm} />
            <SeasonComparison leagueId={team.leagueId} teamId={team.id} matches={matches} />
            <div className="stat-card">
              <div className="mb-4">
                <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">{t('leagueProfile')}</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">{t('teamRadar')}</h2>
              </div>
              <TeamProfileRadar standing={standingsWithForm.find((row) => row.team.id === team.id)} standings={standingsWithForm} />
            </div>
            <div className="stat-card">
              <div className="mb-4">
                <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">{t('seasonProgress')}</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">{t('goalsPerMatchTitle')}</h2>
              </div>
              <TeamMatchGoalsChart matches={matches ?? []} team={team} />
            </div>
          </TabsContent>

          <TabsContent value="form" className="grid items-start gap-4 xl:grid-cols-2">
            <PositionHistory team={team} matches={leagueMatches} standings={official} />
            <section className="stat-card" aria-labelledby="points-trend-heading">
              <h2 id="points-trend-heading" className="mb-3 text-lg font-semibold tracking-tight">{t('pointsTrend')}</h2>
              <TeamPointsTrendChart matches={matches ?? []} team={team} />
            </section>
          </TabsContent>
          </>
          )}
        </Tabs>
        </StaggerGridItem>
      </StaggerGrid>
    </PageWrapper>
  )
}
