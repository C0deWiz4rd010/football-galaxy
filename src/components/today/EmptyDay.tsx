import { AlertCircle, ArrowLeft, ArrowRight, CalendarX2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { useDayBoard, useMatchDaySearch } from '@/hooks/queries/scores'
import { getLeague } from '@/lib/leagues'
import { mergeScores } from '@/lib/liveScores'
import { localDayKey } from '@/lib/matches'
import { countdown, firstKickoff, sortByKickoff, withoutLiveScore } from '@/lib/today'
import type { LeagueId, Match } from '@/services/types'

import { formatDay, searchForDay } from './dayLinks'
import { FailedLeagues } from './FailedLeagues'
import { MatchList, MatchListSkeleton } from './MatchList'

interface EmptyDayProps {
  leagueIds: LeagueId[]
  /** Leagues the page already reports as failed. */
  reported: LeagueId[]
  day: string
  today: string
  now: number
}

/** One card for a day; the league is named once, or per row when several play. */
function PreviewCard({ matches }: { matches: Match[] }) {
  const single = matches.every((match) => match.leagueId === matches[0]?.leagueId) ? matches[0] : undefined
  return (
    <div className="stat-card p-0">
      {single ? <h3 className="border-b border-border/50 px-3 py-2.5 text-sm font-semibold">{getLeague(single.leagueId).name}</h3> : null}
      <MatchList matches={matches} showLeague={!single} />
    </div>
  )
}

/** A day without matches: the next match day with a countdown, and ways to get there. */
export function EmptyDay({ leagueIds, reported, day, today, now }: EmptyDayProps) {
  const { t } = useLocale()
  const [params] = useSearchParams()
  const search = useMatchDaySearch(leagueIds, day)
  const { previous, next } = search
  const matchesOn = (wanted?: string) => sortByKickoff(search.matches.filter((match) => localDayKey(match.utcDate) === wanted))
  // Month lists can be an hour old: running matches need today's scores.
  const current = useDayBoard(leagueIds, today, { enabled: next === today })

  // The day failed for these leagues, but the month list may know their matches.
  const known = matchesOn(day).filter((match) => reported.includes(match.leagueId)).map(withoutLiveScore)
  if (known.length) {
    return (
      <section aria-labelledby="known-matches" className="space-y-3">
        <div>
          <h2 id="known-matches" className="text-lg font-semibold tracking-tight">
            {t('matchesFromSchedule')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('matchesFromScheduleHint')}</p>
        </div>
        <PreviewCard matches={known} />
      </section>
    )
  }

  const matches = mergeScores(matchesOn(next), current.matches)
  const title = t(reported.length ? 'noMatchesReachable' : day === today ? 'noMatchesToday' : 'noMatchesOnDay')
  const dayButton = (target: string, forward: boolean) => (
    <Button asChild variant={forward ? 'default' : 'outline'} className="h-11 px-3 sm:px-4">
      <Link to={{ search: searchForDay(params, target, today) }} preventScrollReset>
        {forward ? null : <ArrowLeft className="size-4" aria-hidden />}
        {t(forward ? 'toNextMatchDay' : 'toPreviousMatchDay')}
        {forward ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Link>
    </Button>
  )
  const failed = <FailedLeagues leagueIds={search.failed.filter((id) => !reported.includes(id))} onRetry={search.refetch} />

  // Until every league has answered, an earlier match day may still turn up.
  if (search.isPending) {
    return (
      <>
        <p role="status" className="text-sm text-muted-foreground">
          {title} {t('findingNextMatchDay')}
        </p>
        <MatchListSkeleton rows={4} />
      </>
    )
  }

  if (!next) {
    const unknown = search.failed.length > 0
    return (
      <>
        {failed}
        <EmptyState
          icon={unknown ? AlertCircle : CalendarX2}
          headingAs="h2"
          title={title}
          description={t(unknown ? 'nextMatchDayUnknown' : 'noNextMatchDay')}
        />
        {previous ? <div className="flex justify-center">{dayButton(previous, false)}</div> : null}
      </>
    )
  }

  const first = firstKickoff(matches)
  const left = first ? countdown(first.utcDate, now) : undefined
  return (
    <>
      {failed}
      <section aria-labelledby="next-match-day" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <h2 id="next-match-day" className="mt-1 text-lg font-semibold tracking-tight">
              {t('nextMatchDay', { date: formatDay(next, { weekday: 'long', day: 'numeric', month: 'long' }) })}
            </h2>
            {left ? (
              <p className="mt-1 text-sm tabular-nums">
                {left.days
                  ? t('countdownDays', { days: left.days, hours: left.hours })
                  : left.hours
                    ? t('countdownHours', { hours: left.hours, minutes: left.minutes })
                    : t('countdownMinutes', { minutes: left.minutes })}
              </p>
            ) : matches.some((match) => match.timeTbd) ? (
              <p className="mt-1 text-sm text-muted-foreground">{t('kickoffTimesOpen')}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {previous ? dayButton(previous, false) : null}
            {dayButton(next, true)}
          </div>
        </div>
        <PreviewCard matches={matches} />
      </section>
    </>
  )
}
