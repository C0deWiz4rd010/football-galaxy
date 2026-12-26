import { useState, type ReactNode } from 'react'

import { ArrowLeftRight, CircleDot, CircleX } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/shared/EmptyState'
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { playerPath } from '@/lib/matchPath'
import { withRunningScore, type ScoredEvent } from '@/lib/timeline'
import { cn } from '@/lib/utils'
import type { Club, Match, PersonRef, TimelineEvent, TimelineKind } from '@/services/types'

type Sides = Pick<Match, 'homeTeam' | 'awayTeam' | 'homeScore' | 'awayScore'>

const KIND: Record<TimelineKind, MessageKey> = {
  kickoff: 'eventKickoff',
  goal: 'eventGoal',
  'penalty-missed': 'eventPenaltyMissed',
  yellow: 'eventYellow',
  red: 'eventRed',
  substitution: 'eventSubstitution',
  halftime: 'eventHalftime',
  'second-half': 'eventSecondHalf',
  'full-time': 'eventFullTime',
  'extra-time': 'wcExtraTime',
  shootout: 'eventShootout',
}

function KindIcon({ kind }: { kind: TimelineKind }): ReactNode {
  if (kind === 'yellow' || kind === 'red') return <span className={cn('mx-0.5 block h-4 w-3 shrink-0 rounded-[2px]', kind === 'red' ? 'bg-red-500' : 'bg-yellow-400')} aria-hidden />
  const Icon = kind === 'goal' ? CircleDot : kind === 'substitution' ? ArrowLeftRight : CircleX
  return <Icon className={cn('size-4 shrink-0', kind === 'goal' ? 'text-success-fg' : 'text-muted-foreground')} aria-hidden />
}

function PlayerLink({ player, club, className }: { player: PersonRef; club: Club; className?: string }) {
  const path = player.id && playerPath(club, player.id)
  if (!path) return <span className={className}>{player.name}</span>
  return (
    <Link to={path} className={cn('rounded-xs hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}>
      {player.name}
    </Link>
  )
}

function EventText({ event, club }: { event: TimelineEvent; club: Club }) {
  const { t } = useLocale()
  const suffix = event.goalKind === 'own' ? t('ownGoalShort') : event.goalKind === 'penalty' ? t('penaltyShort') : null
  // For own goals the feed names nobody who assisted.
  const showsRelated = event.related && (event.kind === 'substitution' || (event.kind === 'goal' && event.goalKind !== 'own'))
  return (
    <div className="min-w-0 break-words text-sm">
      <span className="sr-only">{t(KIND[event.kind])}: </span>
      {event.player ? <PlayerLink player={event.player} club={club} className="inline-block py-1 font-semibold" /> : <span aria-hidden>{t(KIND[event.kind])}</span>}
      {suffix ? ` (${suffix})` : null}
      {event.kind === 'penalty-missed' && event.player ? <span className="block text-xs text-muted-foreground" aria-hidden>{t(KIND[event.kind])}</span> : null}
      {showsRelated ? (
        <span className="block text-xs text-muted-foreground">
          {t(event.kind === 'substitution' ? 'cameOnFor' : 'assistBy')} <PlayerLink player={event.related!} club={club} />
        </span>
      ) : null}
    </div>
  )
}

function EventRow({ item: { event, score }, match, isNew }: { item: ScoredEvent; match: Sides; isNew: boolean }) {
  const { t } = useLocale()
  if (!event.side) {
    return (
      <li className={cn('flex items-center gap-3 py-2 text-xs font-semibold text-muted-foreground', isNew && 'fg-reveal')}>
        <span className="h-px flex-1 bg-border" aria-hidden />
        {t(KIND[event.kind])}
        {score ? <span className="font-mono tabular-nums text-foreground">{score}</span> : null}
        <span className="h-px flex-1 bg-border" aria-hidden />
      </li>
    )
  }
  const home = event.side === 'home'
  // An own goal counts for this club, but its scorer plays for the other one.
  const club = home === (event.goalKind !== 'own') ? match.homeTeam : match.awayTeam
  return (
    <li className={cn('grid grid-cols-[minmax(0,1fr)_3.75rem_minmax(0,1fr)] items-start gap-2 py-1.5', isNew && 'fg-reveal')}>
      <div className="col-start-2 row-start-1 flex flex-col items-center pt-1 text-xs tabular-nums text-muted-foreground">
        {event.minute}
        {score ? <span className="mt-0.5 rounded-sm bg-foreground/8 px-1.5 font-mono text-sm font-bold text-foreground">{score}</span> : null}
      </div>
      <div className={cn('row-start-1 flex min-w-0 gap-2', home ? 'col-start-1 flex-row-reverse text-right' : 'col-start-3')}>
        <span className="pt-1.5"><KindIcon kind={event.kind} /></span>
        <span className="sr-only">{(home ? match.homeTeam : match.awayTeam).name}, </span>
        <EventText event={event} club={club} />
      </div>
    </li>
  )
}

/** The course of the match, latest first; events that arrive while the page is open slide in. */
export function MatchTimeline({ match, timeline }: { match: Sides; timeline: TimelineEvent[] }) {
  const { t } = useLocale()
  const [known] = useState<ReadonlySet<string>>(() => new Set(timeline.map((event) => event.id)))
  const items = withRunningScore(timeline, match).reverse()
  return (
    <section className="stat-card" aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="mb-2 text-lg font-semibold tracking-tight">{t('courseHeading')}</h2>
      {items.length ? (
        <ol className="divide-y divide-border/40">
          {items.map((item) => (
            <EventRow key={item.event.id} item={item} match={match} isNew={!known.has(item.event.id)} />
          ))}
        </ol>
      ) : (
        <EmptyState title={t('noEvents')} description={t('noEventsHint')} className="min-h-0 border-0 p-4" />
      )}
    </section>
  )
}
