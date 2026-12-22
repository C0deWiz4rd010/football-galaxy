import { Suspense, useEffect, useMemo, useRef, useState } from 'react'

import { Plus, Star } from 'lucide-react'

import { ClubCard } from '@/components/favorites/ClubCard'
import { MatchRow, PlayerRow } from '@/components/favorites/FollowedRows'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { Freshness } from '@/components/shared/Freshness'
import { Button } from '@/components/ui/button'
import type { FavoriteEntry } from '@/contexts/FavoritesContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useLeagueSummaries, useRefreshLeagues } from '@/hooks/queries/football'
import { useFavorites } from '@/hooks/useFavorites'
import { useLazyDialog } from '@/hooks/useLazyDialog'
import { lazyWithReload } from '@/lib/lazyWithReload'

const ClubPickerDialog = lazyWithReload(() => import('@/components/favorites/ClubPickerDialog'))

const headingClass = 'text-lg font-semibold tracking-tight'

export default function FavoritesPage() {
  const { t } = useLocale()
  const { teams, players, matches, move } = useFavorites()
  const picker = useLazyDialog()
  const total = teams.length + players.length + matches.length

  const leagueIds = useMemo(() => [...new Set(teams.map((team) => team.leagueId))], [teams])
  const { fetchedAt, servedStale, isFetching } = useLeagueSummaries(leagueIds)
  const refresh = useRefreshLeagues(leagueIds)

  const byKickoff = useMemo(
    () => matches.flatMap((match) => (match.utcDate ? [{ ...match, utcDate: match.utcDate }] : [])).sort((a, b) => a.utcDate.localeCompare(b.utcDate)),
    [matches],
  )

  // One announcement per list, set by the move itself: places that shift otherwise stay silent.
  const [moved, setMoved] = useState({ team: '', player: '' })
  const moveEntry = (kind: 'team' | 'player', list: FavoriteEntry[], index: number, by: -1 | 1) => {
    const { id, name } = list[index]!
    move(kind, id, by)
    setMoved((last) => ({ ...last, [kind]: t('entryMoved', { name, position: index + 1 + by, total: list.length }) }))
  }

  // An unfollowed entry takes its focused star with it: continue at the top of
  // the page. Played matches that leave by themselves must not move the focus.
  const clicked = useRef<Element | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(total)
  useEffect(() => {
    if (total < shown.current && clicked.current?.isConnected === false && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
    shown.current = total
    clicked.current = null
  }, [total])

  return (
    <PageWrapper>
      <div
        className="space-y-6"
        onClickCapture={(event) => {
          clicked.current = event.target as Element
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={heading} tabIndex={-1} className="rounded-sm text-2xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {t('favorites')}
            </h1>
            <Freshness fetchedAt={fetchedAt} servedStale={servedStale} isFetching={isFetching} onRefresh={refresh} className="mt-1" />
          </div>
          {total > 0 ? (
            <Button variant="outline" className="h-11" onClick={() => picker.setOpen(true)}>
              <Plus className="size-4" aria-hidden /> {t('addClubs')}
            </Button>
          ) : null}
        </div>

        {total === 0 ? (
          <div className="space-y-4 text-center">
            <EmptyState icon={Star} headingAs="h2" title={t('favoritesEmpty')} description={t('favoritesEmptyHint')} />
            <Button className="h-11" onClick={() => picker.setOpen(true)}>
              {t('chooseClubs')}
            </Button>
          </div>
        ) : null}

        {teams.length ? (
          <section aria-labelledby="favorite-clubs" className="space-y-3">
            <h2 id="favorite-clubs" className={headingClass}>
              {t('favoriteClubs')}
            </h2>
            <ul className="space-y-3">
              {teams.map((team, index) => (
                <ClubCard key={team.id} entry={team} index={index} total={teams.length} onMove={(by) => moveEntry('team', teams, index, by)} />
              ))}
            </ul>
            <p role="status" className="sr-only">
              {moved.team}
            </p>
          </section>
        ) : null}

        {players.length ? (
          <section aria-labelledby="favorite-players" className="stat-card p-4">
            <h2 id="favorite-players" className={headingClass}>
              {t('favoritePlayers')}
            </h2>
            <ul className="mt-2 divide-y divide-border/60">
              {players.map((player, index) => (
                <PlayerRow key={player.id} entry={player} index={index} total={players.length} onMove={(by) => moveEntry('player', players, index, by)} />
              ))}
            </ul>
            <p role="status" className="sr-only">
              {moved.player}
            </p>
          </section>
        ) : null}

        {byKickoff.length ? (
          <section aria-labelledby="favorite-matches" className="stat-card p-4">
            <h2 id="favorite-matches" className={headingClass}>
              {t('favoriteMatches')}
            </h2>
            <ul className="mt-2 divide-y divide-border/60">
              {byKickoff.map((match) => (
                <MatchRow key={match.id} entry={match} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      {picker.mounted ? (
        <Suspense fallback={null}>
          <ClubPickerDialog open={picker.open} onOpenChange={picker.setOpen} />
        </Suspense>
      ) : null}
    </PageWrapper>
  )
}
