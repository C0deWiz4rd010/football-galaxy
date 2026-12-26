import { useMemo } from 'react'
import { useParams } from 'react-router-dom'

import { Star } from 'lucide-react'

import { CompareButton } from '@/components/player/CompareButton'
import { PlayerFormCard } from '@/components/player/PlayerFormCard'
import { PlayerHeader } from '@/components/player/PlayerHeader'
import { BackButton } from '@/components/shared/BackButton'
import { PerformanceChart } from '@/components/player/PerformanceChart'
import { PlayerMatchLog } from '@/components/player/PlayerMatchLog'
import { PlayerRadarChart } from '@/components/player/RadarChart'
import { StatBar } from '@/components/player/StatBar'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { DetailSkeleton } from '@/components/shared/DetailSkeleton'
import { ErrorState, NotFoundState } from '@/components/shared/StatusStates'
import { StaggerGrid, StaggerGridItem } from '@/components/shared/StaggerGrid'
import { ResultsTimeline } from '@/components/team/ResultsTimeline'
import { useLocale } from '@/contexts/LocaleContext'
import { Freshness } from '@/components/shared/Freshness'
import { useLeagueSummary, usePlayer, useRefreshLeagues, useTeam, useTeamMatches } from '@/hooks/queries/football'
import { usePlayerLog } from '@/hooks/queries/clubs'
import { isNotFoundError } from '@/services/errors'
import { useFavorites } from '@/hooks/useFavorites'
import { isLeagueId } from '@/lib/leagues'
import { splitMatches } from '@/lib/matches'
import type { Player } from '@/services/types'
import { useEntityTitle } from '@/app/documentMeta'

function FollowButton({ player }: { player: Player }) {
  const { t } = useLocale()
  const favorites = useFavorites()
  const isFavorite = favorites.isPlayerFavorite(player.id)
  return (
    <button
      type="button"
      onClick={() => favorites.togglePlayer({ id: player.id, leagueId: player.leagueId, name: player.name, image: player.photo })}
      aria-label={isFavorite ? t('unfollowPlayer') : t('followPlayer')}
      title={isFavorite ? t('unfollowPlayer') : t('followPlayer')}
      className={`group inline-flex h-11 w-11 items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        isFavorite
          ? 'border-warning/40 bg-warning/10 text-warning-fg'
          : 'border-border/60 bg-background/40 text-muted-foreground hover:border-warning/40 hover:text-warning-fg'
      }`}
    >
      <Star className={`h-5 w-5 transition-transform group-active:scale-90 ${isFavorite ? 'fill-current' : ''}`} aria-hidden />
    </button>
  )
}

export default function PlayerDetail() {
  const { t } = useLocale()
  const params = useParams()
  const leagueId = isLeagueId(params.leagueId) ? params.leagueId : undefined
  const playerId = params.playerId
  const enabled = Boolean(leagueId && playerId)
  const { data: player, isPending, isFetching, error, refetch } = usePlayer(leagueId, playerId)
  useEntityTitle(player?.name)
  const notFound = isNotFoundError(error)
  const refresh = useRefreshLeagues(useMemo(() => (leagueId ? [leagueId] : []), [leagueId]))
  const { data: leagueSummary } = useLeagueSummary(leagueId)
  const leaderPool = useMemo(() => leagueSummary?.playerPool.map((entry) => entry.player) ?? [], [leagueSummary])
  const { data: matches } = useTeamMatches(leagueId, player?.teamId)
  // Only resolves once the player (and therefore its team id) is known.
  const { data: team } = useTeam(leagueId, player?.teamId)
  const log = usePlayerLog(leagueId, player?.id)

  const playerMatches = useMemo(() => {
    if (!player || !matches) {
      return []
    }

    // Next fixture first, then the latest results, newest first.
    const { upcoming, results } = splitMatches(matches)
    return [...upcoming.slice(0, 1), ...results]
  }, [matches, player])

  if (!enabled || notFound) {
    return (
      <PageWrapper>
        <NotFoundState
          title={t('playerNotFound')}
          description={t('playerNotFoundDescription')}
          backTo={leagueId ? `/${leagueId}` : '/'}
          backLabel={t(leagueId ? 'backToLeague' : 'goHome')}
        />
      </PageWrapper>
    )
  }

  if (error && !player) {
    return (
      <PageWrapper>
        <ErrorState onRetry={() => void refetch()} />
      </PageWrapper>
    )
  }

  if (isPending || !player) {
    return (
      <PageWrapper>
        <DetailSkeleton kind="player" backTo={`/${leagueId}`} />
      </PageWrapper>
    )
  }

  const teamStanding = leagueSummary?.standings.find(
    (standing) => standing.team.id === player.teamId,
  )

  return (
    <PageWrapper>
      <StaggerGrid className="space-y-4">
        <StaggerGridItem>
          <PlayerHeader
            player={player}
            team={team ?? undefined}
            backButton={<BackButton variant="icon" fallbackTo={`/${player.leagueId}`} />}
            action={
              <div className="flex items-center gap-2">
                <FollowButton player={player} />
                <CompareButton to={`/compare?p1=${encodeURIComponent(player.id)}&l1=${player.leagueId}`} />
              </div>
            }
          />
          <Freshness fetchedAt={player.fetchedAt} source="ESPN" isFetching={isFetching} onRefresh={refresh} className="mt-3" />
        </StaggerGridItem>

        <StaggerGridItem className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.72fr)]">
          <div className="space-y-4">
            <StatBar player={player} standing={teamStanding} log={log.data?.matches} />
            <PlayerMatchLog player={player} clubName={team?.name ?? ''} log={log} />
            {/* The radar ranks goals and assists, which says nothing about a goalkeeper. */}
            {player.position === 'GK' ? null : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
                <PlayerRadarChart player={player} pool={leaderPool} />
                <PerformanceChart player={player} />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <PlayerFormCard player={player} log={log} />

            <section className="stat-card">
              <div className="mb-3">
                <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">
                  {t('matchContext')}
                </p>
                <h2 className="mt-1 text-base font-semibold tracking-tight">{t('recentTeamMatches')}</h2>
              </div>
              {team ? (
                <ResultsTimeline matches={playerMatches.slice(0, 4)} team={team} />
              ) : (
                <EmptyState
                  title={t('noMatchContext')}
                  description={t('noMatchContextHint')}
                />
              )}
            </section>
          </div>
        </StaggerGridItem>
      </StaggerGrid>
    </PageWrapper>
  )
}
