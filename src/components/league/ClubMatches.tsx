import { useMemo } from 'react'

import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { MatchLink } from '@/components/league/MatchLink'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { clubMatches } from '@/lib/tableScopes'
import { cn, formatDate } from '@/lib/utils'
import type { Match, Team } from '@/services/types'

function MatchRows({ title, matches, teamId }: { title: MessageKey; matches: Match[]; teamId: string }) {
  const { t } = useLocale()
  if (!matches.length) return null
  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground">{t(title)}</h3>
      <ul className="mt-1 divide-y divide-border/40">
        {matches.map((match) => {
          const home = match.homeTeam.id === teamId
          const opponent = home ? match.awayTeam : match.homeTeam
          const scored = match.homeScore !== undefined && match.awayScore !== undefined
          const text = scored ? `${match.homeScore}:${match.awayScore}` : match.timeTbd ? t('kickoffTbd') : formatDate(match.utcDate)
          return (
            <li key={match.id} className="relative flex min-h-11 items-center gap-2 text-sm">
              <TeamCrest team={opponent} size={20} />
              <span className="min-w-0 flex-1 truncate">
                {opponent.name} <span className="text-xs text-muted-foreground">({t(home ? 'scopeHome' : 'scopeAway')})</span>
              </span>
              <MatchLink match={match} text={text} className={cn('shrink-0 tabular-nums', scored ? 'font-mono font-bold' : 'text-xs text-muted-foreground')}>
                {text}
              </MatchLink>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** What a table row opens to: the club's last five and next three matches. */
export function ClubMatches({ id, team, matches, className }: { id: string; team: Team; matches: Match[]; className?: string }) {
  const { t } = useLocale()
  const { last, next } = useMemo(() => clubMatches(matches, team.id), [matches, team.id])
  return (
    <div id={id} className={className}>
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
        <MatchRows title="lastMatches" matches={last} teamId={team.id} />
        <MatchRows title="nextMatches" matches={next} teamId={team.id} />
      </div>
      <Link to={`/${team.leagueId}/team/${team.id}`} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {t('toClubPage')}
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </div>
  )
}
