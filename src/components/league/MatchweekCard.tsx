import { useMemo } from 'react'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { MatchLink } from '@/components/league/MatchLink'
import { EmptyState } from '@/components/shared/EmptyState'
import { MatchStar } from '@/components/shared/MatchStar'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import { useUrlParam } from '@/hooks/useUrlState'
import { currentMatchweekIndex, groupMatchweeks, type Matchweek } from '@/lib/matchweeks'
import { ScoreNote } from '@/components/league/ScoreNote'
import { calledOffKey, stageLabel } from '@/components/league/matchLabels'
import { clubPath, matchPath } from '@/lib/matchPath'
import { localDayKey } from '@/lib/matches'
import { cn } from '@/lib/utils'
import type { Club, Match } from '@/services/types'

/** Group key for games whose date is only a placeholder. */
const TBD = 'tbd'

/** Part of the row's link to the match; links to the club only when the match has no page. */
function TeamCell({ team, align, emphasis, linked }: { team: Club; align: 'left' | 'right'; emphasis: boolean; linked: boolean }) {
  const className = cn(
    'flex min-h-10 min-w-0 items-center gap-2 rounded-xs',
    align === 'right' && 'flex-row-reverse text-right',
    emphasis ? 'font-semibold' : 'text-muted-foreground',
  )
  const content = (
    <>
      <TeamCrest team={team} size={22} />
      <span className="truncate">{team.shortName || team.name}</span>
    </>
  )
  const path = linked ? clubPath(team) : undefined
  if (!path) return <div className={className}>{content}</div>
  return (
    <Link to={path} className={cn(className, 'hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}>
      {content}
    </Link>
  )
}

function MatchRow({ match, timeFormat }: { match: Match; timeFormat: Intl.DateTimeFormat }) {
  const { t } = useLocale()
  const played = typeof match.homeScore === 'number' && typeof match.awayScore === 'number' && (match.status === 'LIVE' || match.status === 'FINISHED')
  const homeWon = played && match.homeScore! > match.awayScore!
  const awayWon = played && match.awayScore! > match.homeScore!
  const linksClubs = !matchPath(match)
  const text = played
    ? `${match.homeScore}:${match.awayScore}`
    : match.status === 'POSTPONED'
      ? t(calledOffKey(match.calledOff))
      : match.timeTbd
        ? t('kickoffTbd')
        : timeFormat.format(new Date(match.utcDate))
  return (
    <li className="relative grid min-h-12 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-1 py-1 text-sm sm:gap-2">
      <TeamCell team={match.homeTeam} align="right" emphasis={!played || homeWon || !awayWon} linked={linksClubs} />
      <MatchLink
        match={match}
        text={text}
        className={cn(
          'min-w-[4.5rem] rounded-sm px-2 py-1 text-center font-mono tabular-nums',
          match.status === 'LIVE' ? 'bg-live/12 font-bold text-live' : played ? 'bg-foreground/5 font-bold' : 'text-xs text-muted-foreground',
        )}
      >
        {text}
        {match.status === 'LIVE' ? <span className="sr-only"> ({t('liveShort')})</span> : null}
        <ScoreNote match={match} className="block" />
      </MatchLink>
      <TeamCell team={match.awayTeam} align="left" emphasis={!played || awayWon || !homeWon} linked={linksClubs} />
      <MatchStar match={match} className="relative z-sticky -mr-2" />
    </li>
  )
}

/**
 * The round a link points to, or -1. Date clusters are named after their first
 * kick-off, so such a link still finds its round once matchday numbers arrive.
 */
function findRound(weeks: Matchweek[], id: string | null): number {
  if (!id) return -1
  const byId = weeks.findIndex((week) => week.id === id)
  if (byId >= 0) return byId
  const byStart = weeks.findIndex((week) => week.start === id)
  return byStart >= 0 ? byStart : weeks.findIndex((week) => week.matches.some((match) => match.utcDate === id))
}

/**
 * Fixtures and results by matchday; arrows step through the season. Until the
 * matchday numbers are known, rounds are date clusters. Games without a fixed
 * kick-off are listed under their own heading, not under a placeholder date.
 * A cup passes its own `weeks`.
 */
export function MatchweekCard({ matches, weeks: given }: { matches?: Match[]; weeks?: Matchweek[] }) {
  const { t, locale } = useLocale()
  const weeks = useMemo(() => given ?? groupMatchweeks(matches ?? []), [given, matches])
  const [round, setRound] = useUrlParam('round')
  const currentIndex = currentMatchweekIndex(weeks)
  const pickedIndex = findRound(weeks, round)
  const index = pickedIndex >= 0 ? pickedIndex : currentIndex
  const show = (next: number) => setRound(next === currentIndex ? undefined : weeks[next]?.id)
  const week = weeks[index]

  const intlLocale = locale === 'de' ? 'de-DE' : 'en-GB'
  const dayFormat = useMemo(() => new Intl.DateTimeFormat(intlLocale, { weekday: 'short', day: 'numeric', month: 'short' }), [intlLocale])
  const timeFormat = useMemo(() => new Intl.DateTimeFormat(intlLocale, { hour: '2-digit', minute: '2-digit' }), [intlLocale])
  const rangeFormat = useMemo(() => new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short' }), [intlLocale])

  const days = useMemo(() => {
    const byDay = new Map<string, Match[]>()
    for (const match of week?.matches ?? []) {
      const key = match.timeTbd ? TBD : localDayKey(match.utcDate)
      byDay.set(key, [...(byDay.get(key) ?? []), match])
    }
    return [...byDay.entries()].sort(([a], [b]) => Number(a === TBD) - Number(b === TBD))
  }, [week])

  return (
    <section className="stat-card" aria-labelledby="fixtures-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">{t('fixturesEyebrow')}</p>
          <h2 id="fixtures-heading" className="mt-1 text-lg font-semibold tracking-tight">
            {t('fixturesResults')}
          </h2>
        </div>
        {week ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => show(index - 1)}
              disabled={index === 0}
              aria-label={t('previousRound')}
              className="flex size-11 items-center justify-center rounded-full border border-border/60 transition-colors hover:bg-foreground/5 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-[8.5rem] text-center text-sm" aria-live="polite">
              <span className="block font-semibold">
                {week.stage ? stageLabel(week.stage, t) : week.matchday ? `${t('matchday')} ${week.matchday}` : rangeFormat.formatRange(new Date(week.start), new Date(week.end))}
              </span>
              <span className="block text-xs text-muted-foreground">
                {week.stage || week.matchday
                  ? rangeFormat.formatRange(new Date(week.start), new Date(week.end))
                  : t('roundOf', { index: index + 1, total: weeks.length })}
              </span>
            </p>
            <button
              type="button"
              onClick={() => show(index + 1)}
              disabled={index >= weeks.length - 1}
              aria-label={t('nextRound')}
              className="flex size-11 items-center justify-center rounded-full border border-border/60 transition-colors hover:bg-foreground/5 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      {!week ? (
        <EmptyState title={t('noFixtures')} description={t('noFixturesHint')} className="min-h-0 border-0 p-0" />
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
          {days.map(([day, dayMatches]) => (
            <div key={day}>
              <h3 className="border-b border-border/60 pb-1 text-xs font-semibold uppercase tracking-eyebrow text-muted-foreground">
                {day === TBD ? t('datesTbdHeading') : dayFormat.format(new Date(`${day}T12:00:00`))}
              </h3>
              <ul className="divide-y divide-border/40">
                {dayMatches.map((match) => (
                  <MatchRow key={match.id} match={match} timeFormat={timeFormat} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
