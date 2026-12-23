import { CircleDot } from 'lucide-react'
import { Link } from 'react-router-dom'

import { calledOffKey, EventPlayer } from '@/components/league/matchLabels'
import { AssetImage } from '@/components/shared/AssetImage'
import { MatchStar } from '@/components/shared/MatchStar'
import { useLocale } from '@/contexts/LocaleContext'
import { getCrestSources } from '@/lib/assetSources'
import { getLeague } from '@/lib/leagues'
import { eventLines } from '@/lib/today'
import { cn, currentLocaleTag } from '@/lib/utils'
import { createTeamCrest } from '@/lib/visualAssets'
import type { Match, MatchEvent, Team } from '@/services/types'

/** Kick-off time, running minute or outcome. */
function MatchStatus({ match, showLeague }: { match: Match; showLeague?: boolean }) {
  const { t } = useLocale()
  const league = getLeague(match.leagueId)
  return (
    <div className="flex min-h-11 w-16 shrink-0 flex-col justify-center text-xs tabular-nums">
      {match.status === 'LIVE' ? (
        <span className="flex items-center gap-1.5 font-semibold text-live">
          <span className="size-1.5 shrink-0 rounded-full bg-live" aria-hidden />
          {match.minute === 'HT' ? t('halftimeShort') : match.minute || t('liveShort')}
        </span>
      ) : match.status === 'FINISHED' ? (
        <span className="text-muted-foreground">{t('wcFullTimeShort')}</span>
      ) : match.status === 'POSTPONED' ? (
        <span className="text-2xs font-medium text-warning-fg">{t(calledOffKey(match.calledOff))}</span>
      ) : match.timeTbd ? (
        <span className="text-muted-foreground">{t('kickoffTbd')}</span>
      ) : (
        <time dateTime={match.utcDate} className="font-medium">
          {new Date(match.utcDate).toLocaleTimeString(currentLocaleTag(), { hour: '2-digit', minute: '2-digit' })}
        </time>
      )}
      {showLeague ? (
        <span className="text-2xs text-muted-foreground" title={league.name}>
          <span aria-hidden>{league.abbreviation}</span>
          <span className="sr-only">{league.name}</span>
        </span>
      ) : null}
    </div>
  )
}

function ClubLink({ team, side }: { team: Team; side: MatchEvent['side'] }) {
  return (
    <Link
      to={`/${team.leagueId}/team/${team.id}`}
      aria-label={team.name}
      title={team.name}
      className={cn(
        'flex min-h-11 min-w-0 items-center gap-1.5 rounded-sm text-sm font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-2',
        // Crests meet at the score; the name follows outwards.
        side === 'home' && 'flex-row-reverse text-right',
      )}
    >
      <AssetImage
        src={team.crest}
        fallbackSrc={[...getCrestSources(team), createTeamCrest(team.shortName, team.primaryColor, team.secondaryColor)]}
        alt=""
        width={22}
        height={22}
        className="size-[22px] shrink-0 object-contain"
      />
      {/* From md the sidebar takes the width that full names need. */}
      <span className="truncate lg:hidden">{team.shortName}</span>
      <span className="hidden truncate lg:block">{team.name}</span>
    </Link>
  )
}

function SideEvents({ match, side }: { match: Match; side: MatchEvent['side'] }) {
  const { t } = useLocale()
  const lines = eventLines(match.events, side)
  if (!lines.length) return null
  return (
    <ul className={cn('row-start-2 min-w-0 space-y-0.5 pb-2 text-2xs text-muted-foreground', side === 'home' ? 'col-start-1 text-right' : 'col-start-3')}>
      {lines.map(({ event, minutes }) => (
        <li key={event.id} className="break-words">
          {event.type === 'red' ? (
            <span className="mr-1 inline-block h-2.5 w-[7px] rounded-[1px] bg-red-500 align-[-1px]" aria-hidden />
          ) : (
            <CircleDot className="mr-1 inline size-2.5 align-[-1px]" aria-hidden />
          )}
          <span className="sr-only">{t(event.type === 'red' ? 'eventRed' : 'eventGoal')}: </span>
          <EventPlayer event={event} />
          {minutes.length ? ` ${minutes.join(', ')}` : null}
        </li>
      ))}
    </ul>
  )
}

function MatchRow({ match, showLeague, newGoal }: { match: Match; showLeague?: boolean; newGoal: boolean }) {
  const { t } = useLocale()
  const played = match.status === 'LIVE' || match.status === 'FINISHED'
  return (
    <li data-match={match.id} className="flex items-start gap-1 px-2 sm:px-3">
      <MatchStatus match={match} showLeague={showLeague} />
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-1 sm:gap-x-2">
        <ClubLink team={match.homeTeam} side="home" />
        <div className="flex min-h-11 min-w-12 flex-col items-center justify-center">
          <span
            className={cn(
              'rounded-sm px-1.5 text-base tabular-nums',
              played ? 'font-bold' : 'text-muted-foreground',
              newGoal ? 'fg-goal text-foreground' : match.status === 'LIVE' && 'text-live',
            )}
          >
            {played ? `${match.homeScore ?? '–'}:${match.awayScore ?? '–'}` : '–'}
          </span>
          {/* Screen readers hear the goal from the page's live region. */}
          {newGoal ? (
            <span className="text-2xs font-semibold leading-none text-warning-fg" aria-hidden>
              {t('eventGoal')}!
            </span>
          ) : null}
        </div>
        <ClubLink team={match.awayTeam} side="away" />
        <SideEvents match={match} side="home" />
        <SideEvents match={match} side="away" />
      </div>
      <MatchStar match={match} />
    </li>
  )
}

interface MatchListProps {
  matches: Match[]
  /** Name the league per row, for lists across leagues. */
  showLeague?: boolean
  newGoals?: ReadonlySet<string>
}

export function MatchList({ matches, showLeague, newGoals }: MatchListProps) {
  return (
    <ul className="divide-y divide-border/50">
      {matches.map((match) => (
        <MatchRow key={match.id} match={match} showLeague={showLeague} newGoal={newGoals?.has(match.id) ?? false} />
      ))}
    </ul>
  )
}

export function MatchListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="stat-card animate-pulse divide-y divide-border/50 p-0" aria-hidden>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex h-12 items-center gap-4 px-3">
          <div className="h-3 w-10 rounded bg-muted" />
          <div className="mx-auto h-4 w-3/5 rounded bg-muted" />
          <div className="size-4 rounded-full bg-muted" />
        </div>
      ))}
    </div>
  )
}
