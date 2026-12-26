import { useMemo } from 'react'

import { Link } from 'react-router-dom'

import { MatchList } from '@/components/today/MatchList'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'
import type { useClubCup } from '@/hooks/queries/cups'
import { splitMatches } from '@/lib/matches'
import { formatDate } from '@/lib/utils'
import type { Match } from '@/services/types'

/** A list of matches on different days needs their dates. */
function DatedMatches({ title, matches }: { title: string; matches: Match[] }) {
  if (!matches.length) return null
  return (
    <div>
      <h3 className="px-2 text-xs font-semibold uppercase tracking-eyebrow text-muted-foreground sm:px-3">{title}</h3>
      {matches.map((match) => (
        <div key={match.id} className="border-b border-border/40 pt-2 last:border-b-0">
          <p className="px-2 text-xs text-muted-foreground sm:px-3">{formatDate(match.utcDate)}</p>
          <MatchList matches={[match]} />
        </div>
      ))}
    </div>
  )
}

/** A club's European season, apart from its league. Nothing for clubs that do not play in Europe. */
export function ClubCupCard({ european: { cup, standing, matches, isError, refetch } }: { european: ReturnType<typeof useClubCup> }) {
  const { t } = useLocale()
  const { upcoming, results } = useMemo(() => splitMatches(matches ?? []), [matches])
  if (isError) {
    return (
      <section className="stat-card flex flex-wrap items-center justify-between gap-3" role="status">
        <p className="text-sm text-warning-fg">{t('cupUnavailable')}</p>
        <Button variant="outline" className="h-11" onClick={refetch}>
          {t('retry')}
        </Button>
      </section>
    )
  }
  if (!cup) return null
  return (
    <section className="stat-card" aria-labelledby="club-cup-heading">
      <div className="mb-3 flex items-center gap-3">
        <img src={cup.logo} alt="" width={36} height={36} className="size-9 shrink-0 rounded-sm bg-white/90 object-contain p-1" />
        <div className="min-w-0">
          <h2 id="club-cup-heading" className="text-lg font-semibold tracking-tight">
            <Link to={`/${cup.id}`} className="rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {cup.name}
            </Link>
          </h2>
          {standing ? (
            <p className="text-sm tabular-nums text-muted-foreground">
              {t('leaguePhase')}: {t('standingShort', { position: standing.position, points: standing.points })}
            </p>
          ) : null}
        </div>
      </div>
      {matches ? (
        <div className="grid grid-cols-1 items-start gap-x-6 gap-y-4 lg:grid-cols-2">
          <DatedMatches title={t('nextMatches')} matches={upcoming.slice(0, 3)} />
          <DatedMatches title={t('tabResults')} matches={results.slice(0, 5)} />
        </div>
      ) : (
        <Skeleton className="h-40" />
      )}
    </section>
  )
}
