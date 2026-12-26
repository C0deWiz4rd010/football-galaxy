import { useEffect, useRef, useState, type RefObject } from 'react'

import { CircleDot, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { calledOffKey, countdownLabel, EventPlayer, kickoffLabel, liveClock, roundLabel } from '@/components/league/matchLabels'
import { ScoreNote } from '@/components/league/ScoreNote'
import { BackButton } from '@/components/shared/BackButton'
import { Freshness } from '@/components/shared/Freshness'
import { MatchStar } from '@/components/shared/MatchStar'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import type { MatchCenter } from '@/hooks/queries/match'
import { useNow } from '@/hooks/useNow'
import { getCompetition } from '@/lib/competitions'
import { clubPath } from '@/lib/matchPath'
import { eventLines } from '@/lib/today'
import { cn, currentLocaleTag } from '@/lib/utils'
import type { Club as ClubData, Match, MatchEvent } from '@/services/types'

import { MatchActions } from './MatchActions'

const isPlayed = (match: Match) => (match.status === 'LIVE' || match.status === 'FINISHED') && match.homeScore !== undefined && match.awayScore !== undefined

/** True once `target` has scrolled up behind the app header. */
function useScrolledPast(target: RefObject<HTMLElement | null>): boolean {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const element = target.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => entry && setPast(!entry.isIntersecting && entry.boundingClientRect.top < 100), { rootMargin: '-80px 0px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [target])
  return past
}

/** Minute, outcome or kick-off of the match in a few words. */
function MatchState({ match, className }: { match: Match; className?: string }) {
  const { t } = useLocale()
  if (match.status === 'LIVE') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 font-semibold text-live', className)}>
        <span className="size-1.5 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
        {liveClock(match, t)}
      </span>
    )
  }
  if (match.status === 'POSTPONED') return <span className={cn('font-semibold text-warning-fg', className)}>{t(calledOffKey(match.calledOff))}</span>
  return <span className={cn('text-muted-foreground', className)}>{t(match.status === 'FINISHED' ? 'fullTime' : 'upcoming')}</span>
}

function Club({ team }: { team: ClubData }) {
  const path = clubPath(team)
  const className = 'flex min-w-0 flex-col items-center gap-2 rounded-md text-center'
  const content = (
    <>
      <TeamCrest team={team} size={64} priority />
      <span className="max-w-full break-words text-sm font-semibold leading-tight sm:text-base">{team.name}</span>
    </>
  )
  if (!path) return <div className={className}>{content}</div>
  return (
    <Link to={path} className={cn(className, 'hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}>
      {content}
    </Link>
  )
}

function Scorers({ match, side }: { match: Match; side: MatchEvent['side'] }) {
  const { t } = useLocale()
  const lines = eventLines(match.events, side)
  return (
    <ul className={cn('min-w-0 space-y-1 text-xs text-muted-foreground', side === 'home' && 'text-right')}>
      {lines.map(({ event, minutes }) => (
        <li key={event.id} className="break-words">
          {event.type === 'red' ? (
            <span className="mr-1 inline-block h-2.5 w-[7px] rounded-[1px] bg-red-500 align-[-1px]" aria-hidden />
          ) : (
            <CircleDot className="mr-1 inline size-3 align-[-2px]" aria-hidden />
          )}
          <span className="sr-only">{t(event.type === 'red' ? 'eventRed' : 'eventGoal')}: </span>
          <EventPlayer event={event} /> <span className="tabular-nums">{minutes.join(', ')}</span>
        </li>
      ))}
    </ul>
  )
}

/** The score while the head of the page is out of view. Repeats the head, so it is hidden from screen readers. */
function CompactScore({ match }: { match: Match }) {
  return (
    <div className="absolute inset-x-0 top-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border/60 bg-background/95 px-3 py-2 text-sm font-semibold shadow-fg-3 backdrop-blur fg-reveal">
      <span className="flex min-w-0 items-center justify-end gap-2">
        <span className="truncate">{match.homeTeam.shortName}</span>
        <TeamCrest team={match.homeTeam} size={22} />
      </span>
      <span className="flex flex-col items-center leading-tight">
        {isPlayed(match) ? <span className="font-mono text-base tabular-nums">{`${match.homeScore}:${match.awayScore}`}</span> : null}
        <MatchState match={match} className="text-2xs" />
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <TeamCrest team={match.awayTeam} size={22} />
        <span className="truncate">{match.awayTeam.shortName}</span>
      </span>
    </div>
  )
}

export function MatchHeader({ match, center }: { match: Match; center: MatchCenter }) {
  const { t } = useLocale()
  const now = useNow(30_000)
  const scoreRef = useRef<HTMLDivElement>(null)
  const past = useScrolledPast(scoreRef)
  const { details, newGoal } = center
  const league = getCompetition(match.leagueId)
  const round = roundLabel(match, t)
  const played = isPlayed(match)
  const countdown = match.status === 'SCHEDULED' && !match.timeTbd ? countdownLabel(match.utcDate, now, t) : undefined
  const kickoff =
    match.status === 'SCHEDULED' && !match.timeTbd
      ? new Date(match.utcDate).toLocaleTimeString(currentLocaleTag(), { hour: '2-digit', minute: '2-digit' })
      : '–'
  const place = [match.venue, details?.city].filter(Boolean).join(', ')

  return (
    <>
      <div className="pointer-events-none sticky top-header-offset z-sticky !mt-0 h-0" aria-hidden>
        {past ? <CompactScore match={match} /> : null}
      </div>
      <section className="stat-card !mt-0 rounded-xl p-4 shadow-fg-2 sm:p-6" style={{ backgroundImage: `radial-gradient(circle at top, ${league.color}22, transparent 45%)` }}>
        <div className="flex items-center justify-between gap-2">
          <BackButton variant="icon" fallbackTo={`/${match.leagueId}`} />
          <p className="min-w-0 text-center text-sm text-muted-foreground">
            <Link to={`/${match.leagueId}`} className="inline-flex min-h-11 items-center font-medium text-foreground hover:text-primary">
              {league.name}
            </Link>
            {round ? (
              <span className="block sm:inline">
                <span className="hidden sm:inline"> · </span>
                {round}
              </span>
            ) : null}
          </p>
          <MatchStar match={match} />
        </div>

        <h1 className="sr-only">
          {match.homeTeam.name} – {match.awayTeam.name}
        </h1>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-3 gap-y-4 sm:gap-x-8">
          <Club team={match.homeTeam} />
          <div ref={scoreRef} className="flex min-w-20 flex-col items-center gap-1 pt-2">
            <p
              className={cn(
                'rounded-md px-2 font-mono text-4xl font-bold leading-tight tabular-nums sm:text-5xl',
                newGoal ? 'fg-goal' : match.status === 'LIVE' && 'text-live',
                !played && 'text-3xl text-muted-foreground sm:text-4xl',
              )}
            >
              {played ? `${match.homeScore}:${match.awayScore}` : kickoff}
            </p>
            <ScoreNote match={match} className="text-sm" />
            <MatchState match={match} className="text-sm" />
          </div>
          <Club team={match.awayTeam} />
          {played && match.events.some((event) => event.type === 'goal' || event.type === 'red') ? (
            <>
              <Scorers match={match} side="home" />
              <span aria-hidden />
              <Scorers match={match} side="away" />
            </>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-sm text-muted-foreground">
          <span>{kickoffLabel(match, t)}</span>
          {place ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {place}
            </span>
          ) : null}
          {details?.attendance ? (
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4 shrink-0" aria-hidden />
              {t('attendance', { count: details.attendance.toLocaleString(currentLocaleTag()) })}
            </span>
          ) : null}
        </div>
        {countdown ? <p className="mt-3 text-center text-lg font-semibold tabular-nums">{countdown}</p> : null}
        <MatchActions match={match} city={details?.city} now={now} />
      </section>
      <Freshness
        fetchedAt={center.fetchedAt}
        servedStale={center.servedStale}
        liveLabel={match.status === 'LIVE' ? t('live') : undefined}
        source="ESPN"
        isFetching={center.isFetching}
        onRefresh={center.refetch}
      />
    </>
  )
}
