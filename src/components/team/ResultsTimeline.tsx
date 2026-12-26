import { MatchLink } from '@/components/league/MatchLink'
import { calledOffKey, kickoffLabel, liveClock } from '@/components/league/matchLabels'
import { resultTone } from '@/components/league/tableStyles'
import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import { cn, formatDate } from '@/lib/utils'
import type { Match, Team } from '@/services/types'

/** A club's matches, one calm row each: opponent, venue and date, result and score (home side first, as everywhere). The row opens the match. */
export function ResultsTimeline({ matches, team }: { matches: Match[]; team?: Team }) {
  const { t } = useLocale()

  if (!matches.length) {
    return <EmptyState title={t('noMatchContext')} description={t('noMatchContextHint')} className="min-h-0 border-0 p-0" />
  }

  return (
    <ol className="divide-y divide-border/50">
      {matches.map((match) => {
        const isHome = team?.id === match.homeTeam.id
        const opponent = isHome ? match.awayTeam : match.homeTeam
        const goalsFor = isHome ? match.homeScore : match.awayScore
        const goalsAgainst = isHome ? match.awayScore : match.homeScore
        const hasScore = (match.status === 'LIVE' || match.status === 'FINISHED') && typeof goalsFor === 'number' && typeof goalsAgainst === 'number'
        const result = !hasScore || match.status !== 'FINISHED' ? null : goalsFor > goalsAgainst ? 'W' : goalsFor === goalsAgainst ? 'D' : 'L'
        const score = hasScore ? `${match.homeScore}:${match.awayScore}` : '–'
        const isLive = match.status === 'LIVE'
        return (
          <li key={match.id} className="relative flex min-h-14 items-center gap-3 rounded-sm hover:bg-foreground/4 compact:min-h-11">
            <TeamCrest team={opponent} size={28} />
            <div className="min-w-0 flex-1 py-1">
              <p className="truncate text-sm font-medium">{opponent.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[
                  t(isHome ? 'scopeHome' : 'scopeAway'),
                  match.status === 'SCHEDULED' ? kickoffLabel(match, t) : formatDate(match.utcDate),
                  match.matchday > 0 && `${t('matchday')} ${match.matchday}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {match.status === 'POSTPONED' ? <span className="text-xs font-medium text-warning-fg">{t(calledOffKey(match.calledOff))}</span> : null}
            {isLive ? <span className="text-xs font-semibold text-live">{liveClock(match, t)}</span> : null}
            <MatchLink match={match} text={score} className={cn('min-w-8 text-right font-mono font-semibold tabular-nums', isLive && 'text-live', !hasScore && 'text-muted-foreground')}>
              {score}
            </MatchLink>
            {result ? (
              <span className={cn('grid size-[1.125rem] shrink-0 place-items-center rounded-xs text-2xs font-bold leading-none', resultTone[result])}>{t(`result${result}`)}</span>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
