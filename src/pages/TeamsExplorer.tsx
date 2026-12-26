import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import { ArrowUpDown, Search, Shield, Trophy, Users } from 'lucide-react'

import { PageWrapper } from '@/components/layout/PageWrapper'
import { AssetImage } from '@/components/shared/AssetImage'
import { EmptyState } from '@/components/shared/EmptyState'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { StaggerGrid, StaggerGridItem } from '@/components/shared/StaggerGrid'
import { Badge } from '@/components/ui/badge'
import { useLocale } from '@/contexts/LocaleContext'
import { getCrestSources } from '@/lib/assetSources'
import { getLeague, leagues } from '@/lib/leagues'
import { createTeamCrest } from '@/lib/visualAssets'
import { ErrorState } from '@/components/shared/StatusStates'
import { Skeleton } from '@/components/ui/skeleton'
import { Freshness } from '@/components/shared/Freshness'
import { useLeagueSummaries, useRefreshLeagues } from '@/hooks/queries/football'
import { useUrlState, useUrlText } from '@/hooks/useUrlState'
import type { LeagueId } from '@/services/types'

const ALL_LEAGUE_IDS = leagues.map((league) => league.id)
const LEAGUE_FILTERS: readonly (LeagueId | 'all')[] = ['all', ...ALL_LEAGUE_IDS]
const SORT_KEYS = ['position', 'points', 'goalDifference'] as const

export default function TeamsExplorer() {
  const { t } = useLocale()
  const [selectedLeagueId, setSelectedLeagueId] = useUrlState('league', LEAGUE_FILTERS, 'all')
  const [query, setQuery] = useUrlText('q')
  const [sortBy, setSortBy] = useUrlState<(typeof SORT_KEYS)[number]>('sort', SORT_KEYS, 'position')

  const leagueIds = useMemo(() => (selectedLeagueId === 'all' ? ALL_LEAGUE_IDS : [selectedLeagueId]), [selectedLeagueId])
  const refresh = useRefreshLeagues(leagueIds)
  const { summaries, isPending, isError, isFetching, failed, fetchedAt, servedStale, refetch } = useLeagueSummaries(leagueIds)

  const teams = useMemo(
    () =>
      summaries
        .flatMap((summary) =>
          summary.standings.map((standing) => ({ league: summary.league, standing, team: standing.team })),
        )
        .filter(({ team, league }) => {
          const normalized = query.trim().toLowerCase()

          if (!normalized) {
            return true
          }

          return (
            team.name.toLowerCase().includes(normalized) ||
            team.shortName.toLowerCase().includes(normalized) ||
            league.name.toLowerCase().includes(normalized)
          )
        })
        .sort((left, right) => {
          if (sortBy === 'points') {
            return (right.standing?.points ?? -1) - (left.standing?.points ?? -1)
          }

          if (sortBy === 'goalDifference') {
            return (right.standing?.goalDifference ?? -999) - (left.standing?.goalDifference ?? -999)
          }

          return (left.standing?.position ?? 99) - (right.standing?.position ?? 99)
        }),
    [query, sortBy, summaries],
  )

  return (
    <PageWrapper>
      <StaggerGrid className="space-y-5">
        <StaggerGridItem as="section" className="stat-card rounded-xl p-5 shadow-fg-2 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">
                {t('teamExplorerEyebrow')}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                {t('teamExplorerLongTitle')}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                {t('teamExplorerLongSubtitle')}
              </p>
              <Freshness fetchedAt={fetchedAt} servedStale={servedStale} isFetching={isFetching} onRefresh={refresh} className="mt-3" />
              {failed.length && !isError ? (
                <p role="status" className="mt-2 text-sm text-warning-fg">
                  {t('someLeaguesUnavailable', { leagues: failed.map((id) => getLeague(id).name).join(', ') })}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,240px)_auto]">
              <label className="surface-soft flex items-center gap-2 rounded-lg px-3 py-3 focus-within:ring-2 focus-within:ring-ring">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="sr-only">{t('searchTeamsPlaceholder')}</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
                  placeholder={t('searchTeamsPlaceholder')}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'all', label: t('allLeagues') },
                  ...leagues.map((league) => ({ key: league.id, label: league.abbreviation })),
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedLeagueId(item.key as LeagueId | 'all')}
                    aria-pressed={selectedLeagueId === item.key}
                    className={`app-pill inline-flex min-h-11 cursor-pointer items-center px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selectedLeagueId === item.key ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </StaggerGridItem>

        <StaggerGridItem as="section" className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="surface-soft rounded-lg px-4 py-3 text-sm text-muted-foreground">
            {selectedLeagueId !== 'all'
              ? t('showingTeamsInLeague', { count: teams.length })
              : t('showingTeamsAll', { count: teams.length })}
          </div>
          <label className="surface-soft flex items-center gap-2 rounded-lg px-3 py-3 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
            <ArrowUpDown className="h-4 w-4" />
            <span>{t('sortBy')}</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
              className="bg-transparent font-medium text-foreground outline-none"
            >
              <option value="position">{t('sortPosition')}</option>
              <option value="points">{t('sortPoints')}</option>
              <option value="goalDifference">{t('sortGoalDifference')}</option>
            </select>
          </label>
        </StaggerGridItem>

        <StaggerGridItem as="section" className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {isError ? (
            <div className="lg:col-span-2 xl:col-span-3">
              <ErrorState onRetry={refetch} />
            </div>
          ) : null}
          {isPending && teams.length === 0
            ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-48 rounded-lg" />)
            : null}
          {!isPending && !isError && teams.length === 0 ? (
            <div className="lg:col-span-2 xl:col-span-3">
              <EmptyState
                title={t('noTeamsFound')}
                description={t('noTeamsHint')}
              />
            </div>
          ) : null}
          {teams.map(({ league, standing, team }) => (
            <div key={team.id} className="relative">
              <Link
                to={`/${team.leagueId}/team/${team.id}`}
                className="stat-card interactive-card flex h-full cursor-pointer flex-col p-4"
              >
                <div className="flex min-w-0 items-center gap-3 pr-8">
                  <AssetImage
                    src={team.crest}
                    fallbackSrc={[
                      ...getCrestSources(team),
                      createTeamCrest(
                        team.shortName,
                        team.primaryColor ?? league.color,
                        team.secondaryColor,
                        0,
                      ),
                    ]}
                    alt=""
                    className="h-14 w-14 rounded-md object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{team.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{league.name}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge variant="outline">{team.shortName}</Badge>
                  {standing ? <Badge>{t('positionInTable', { position: standing.position })}</Badge> : null}
                </div>

                <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
                  <div className="surface-soft rounded-lg p-3">
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">
                      {t('points')}
                    </p>
                    <p className="mt-1 font-semibold">{standing?.points ?? '-'}</p>
                  </div>
                  <div className="surface-soft rounded-lg p-3">
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">
                      {t('goals')}
                    </p>
                    <p className="mt-1 font-semibold">{standing?.goalsFor ?? '-'}</p>
                  </div>
                  <div className="surface-soft rounded-lg p-3">
                    <p className="text-2xs uppercase tracking-eyebrow text-muted-foreground">
                      {t('gdShort')}
                    </p>
                    <p className="mt-1 font-semibold">{standing?.goalDifference ?? '-'}</p>
                  </div>
                </div>
              </Link>
              <FavoriteStar
                kind="team"
                entry={{ id: team.id, leagueId: team.leagueId, name: team.name, image: team.crest }}
                className="absolute right-1.5 top-1.5"
              />
            </div>
          ))}
        </StaggerGridItem>

        <StaggerGridItem as="section" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="stat-card p-4">
            <Trophy className="h-5 w-5 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-semibold">{t('leagueContextFirst')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('leagueContextFirstBody')}
            </p>
          </div>
          <div className="stat-card p-4">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-semibold">{t('squadJumpOff')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('squadJumpOffBody')}
            </p>
          </div>
          <div className="stat-card p-4">
            <Shield className="h-5 w-5 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-semibold">{t('moreFiltersNext')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('moreFiltersNextBody')}
            </p>
          </div>
        </StaggerGridItem>
      </StaggerGrid>
    </PageWrapper>
  )
}
