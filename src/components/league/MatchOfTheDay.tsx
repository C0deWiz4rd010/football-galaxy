import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { calledOffKey, kickoffLabel, liveClock } from '@/components/league/matchLabels'
import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { clubPath, matchPath } from '@/lib/matchPath'
import type { Club as ClubData, Match } from '@/services/types'

function Club({ team }: { team: ClubData }) {
  return (
    <Link to={clubPath(team) ?? '#'} className="flex min-w-0 flex-col items-center gap-2 rounded-md hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <TeamCrest team={team} size={56} />
      <span className="max-w-full truncate text-sm font-medium">{team.shortName}</span>
    </Link>
  )
}

/** The match `featuredMatch` picked, with the way to its match centre. */
export function MatchOfTheDay({ match }: { match?: Match }) {
  const { t } = useLocale()

  if (!match) {
    return (
      <section className="stat-card">
        <EmptyState title={t('noFeaturedMatch')} description={t('noMatchContextAvailable')} className="min-h-0 border-0 p-0" />
      </section>
    )
  }

  const path = matchPath(match)
  const played = (match.status === 'LIVE' || match.status === 'FINISHED') && match.homeScore !== undefined && match.awayScore !== undefined
  return (
    <section className="stat-card" aria-labelledby="featured-heading">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="featured-heading" className="text-lg font-semibold tracking-tight">{t('matchOfTheDay')}</h2>
        {match.status === 'LIVE' ? (
          <span className="rounded-full bg-live/12 px-2.5 py-0.5 text-xs font-semibold text-live">{liveClock(match, t)}</span>
        ) : (
          <Badge variant="outline">
            {match.status === 'FINISHED' ? t('fullTime') : match.status === 'POSTPONED' ? t(calledOffKey(match.calledOff)) : t('upcoming')}
          </Badge>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center">
        <Club team={match.homeTeam} />
        <p className="font-mono text-3xl font-bold tabular-nums">{played ? `${match.homeScore}:${match.awayScore}` : '–'}</p>
        <Club team={match.awayTeam} />
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">{[kickoffLabel(match, t), match.venue].filter(Boolean).join(' · ')}</p>
      {path ? (
        <Button asChild variant="outline" className="mt-4 h-11 w-full">
          <Link to={path}>
            {t('wcOpenMatch')}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      ) : null}
    </section>
  )
}
