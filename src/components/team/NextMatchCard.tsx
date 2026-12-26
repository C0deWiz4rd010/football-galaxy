import { countdownLabel, kickoffLabel, liveClock, roundLabel } from '@/components/league/matchLabels'
import { MatchLink } from '@/components/league/MatchLink'
import { FormDots } from '@/components/shared/FormDots'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'
import { useNow } from '@/hooks/useNow'
import { getCompetition, isCupId } from '@/lib/competitions'
import type { Club, Match, Standing } from '@/services/types'

/** The club's running or next match, league or Europe, with the time left. */
export function NextMatchCard({ match, standings, isPending, onRetry }: { match?: Match; standings: Standing[]; isPending: boolean; /** Set when the schedule failed to load. */ onRetry?: () => void }) {
  const { t } = useLocale()
  const now = useNow()
  if (!match) {
    return (
      <section className="stat-card" aria-labelledby="next-match-heading">
        <h2 id="next-match-heading" className="text-lg font-semibold tracking-tight">{t('nextMatch')}</h2>
        {onRetry ? (
          <div role="status" className="mt-2 flex flex-wrap items-center gap-3">
            <p className="text-sm text-warning-fg">{t('playerLogFailed')}</p>
            <Button variant="outline" onClick={onRetry}>{t('retry')}</Button>
          </div>
        ) : isPending ? <Skeleton className="mt-3 h-28" /> : <p className="mt-2 text-sm text-muted-foreground">{t('noNextMatch')}</p>}
      </section>
    )
  }

  const running = match.status === 'LIVE'
  const score = running ? `${match.homeScore ?? 0}:${match.awayScore ?? 0}` : '–'
  const left = running || match.timeTbd ? undefined : countdownLabel(match.utcDate, now, t)
  const side = (team: Club) => {
    // Places and form in the league say nothing about a European opponent.
    const standing = isCupId(match.leagueId) ? undefined : standings.find((row) => row.team.id === team.id)
    return (
      <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
        <TeamCrest team={team} size={48} />
        <span className="w-full break-words text-xs font-semibold sm:text-sm leading-tight">{team.name}</span>
        {standing ? (
          <>
            <span className="text-xs tabular-nums text-muted-foreground">{t('standingShort', { position: standing.position, points: standing.points })}</span>
            <FormDots form={standing.form} />
          </>
        ) : null}
      </div>
    )
  }
  return (
    <section className="stat-card relative" aria-labelledby="next-match-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="next-match-heading" className="text-lg font-semibold tracking-tight">{t(running ? 'runningMatch' : 'nextMatch')}</h2>
        <p className="text-xs text-muted-foreground">{[getCompetition(match.leagueId).name, roundLabel(match, t)].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
        {side(match.homeTeam)}
        <MatchLink match={match} text={running ? score : kickoffLabel(match, t)} className="flex min-h-12 min-w-12 items-center justify-center">
          <span className={running ? 'font-mono text-2xl font-bold tabular-nums text-live' : 'text-xl text-muted-foreground'}>{score}</span>
        </MatchLink>
        {side(match.awayTeam)}
      </div>
      <p className="mt-4 text-center text-sm">
        {running ? <span className="font-semibold text-live">{liveClock(match, t)}</span> : <span className="text-muted-foreground">{kickoffLabel(match, t)}</span>}
        {left ? <span className="block font-semibold tabular-nums">{left}</span> : null}
      </p>
    </section>
  )
}
