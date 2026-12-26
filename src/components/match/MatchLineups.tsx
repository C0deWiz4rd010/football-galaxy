import { ArrowDown, ArrowUp, CircleDot } from 'lucide-react'
import type { ReactNode } from 'react'

import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import { formationRows } from '@/lib/formation'
import { playerPath } from '@/lib/matchPath'
import { playerMarks, type PlayerMarks } from '@/lib/timeline'
import { cn } from '@/lib/utils'
import type { Club, Lineup, LineupPlayer, Match, MatchDetails } from '@/services/types'

/** Goals, cards and substitution of a player. */
function Marks({ marks, className }: { marks?: PlayerMarks; className?: string }) {
  const { t } = useLocale()
  if (!marks) return null
  return (
    <span className={cn('inline-flex items-center gap-1 text-2xs tabular-nums', className)}>
      {marks.goals ? (
        <span className="inline-flex items-center">
          <CircleDot className="size-3" aria-hidden />
          <span className="sr-only">{t('eventGoal')} </span>
          {marks.goals > 1 ? marks.goals : null}
        </span>
      ) : null}
      {marks.ownGoals ? <span>{t('ownGoalShort')}</span> : null}
      {marks.yellow ? <span role="img" aria-label={t('eventYellow')} className="h-3 w-2 rounded-[1px] bg-yellow-400" /> : null}
      {marks.red ? <span role="img" aria-label={t('eventRed')} className="h-3 w-2 rounded-[1px] bg-red-500" /> : null}
      {marks.on ? (
        <span className="inline-flex items-center">
          <ArrowUp className="size-3" aria-hidden />
          <span className="sr-only">{t('cameOn')} </span>
          {marks.on}
        </span>
      ) : null}
      {marks.off ? (
        <span className="inline-flex items-center">
          <ArrowDown className="size-3" aria-hidden />
          <span className="sr-only">{t('wentOff')} </span>
          {marks.off}
        </span>
      ) : null}
    </span>
  )
}

/** Links to the player's page when the club has one. */
function PlayerLink({ team, player, className, linkClassName, children }: { team: Club; player: LineupPlayer; className: string; linkClassName: string; children: ReactNode }) {
  const path = playerPath(team, player.id)
  if (!path) return <div title={player.name} className={className}>{children}</div>
  return (
    <Link to={path} title={player.name} className={cn(className, 'focus-visible:outline-none focus-visible:ring-2', linkClassName)}>
      {children}
    </Link>
  )
}

interface PlayersProps {
  team: Club
  marks: Map<string, PlayerMarks>
}

/** The eleven on their side of the pitch, attacking upwards. */
function Pitch({ rows, team, marks }: PlayersProps & { rows: LineupPlayer[][] }) {
  return (
    <ol className="relative flex flex-col-reverse justify-between gap-3 overflow-hidden rounded-lg bg-emerald-800 px-1 py-4 text-white">
      <li className="pointer-events-none absolute inset-2 rounded-sm border border-white/20" aria-hidden>
        <span className="absolute -top-12 left-1/2 size-24 -translate-x-1/2 rounded-full border border-white/20" />
        <span className="absolute bottom-0 left-1/2 h-14 w-1/2 -translate-x-1/2 border border-b-0 border-white/20" />
      </li>
      {rows.map((row) => (
        <li key={row[0]!.id} className="relative">
          <ul className="flex justify-around">
            {row.map((player) => (
              <li key={player.id} className="min-w-0 flex-1">
                <PlayerLink team={team} player={player} className="mx-auto flex min-h-11 max-w-24 flex-col items-center rounded-sm" linkClassName="hover:bg-white/10 focus-visible:ring-white">
                  <span className="grid size-8 place-items-center rounded-full bg-white text-sm font-bold tabular-nums text-emerald-950">{player.number ?? '–'}</span>
                  <span className="mt-0.5 max-w-full truncate px-0.5 text-2xs font-medium">{player.shortName}</span>
                  <Marks marks={marks.get(player.id)} className="max-w-full flex-wrap justify-center" />
                </PlayerLink>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

function PlayerList({ players, team, marks }: PlayersProps & { players: LineupPlayer[] }) {
  return (
    <ul className="divide-y divide-border/40">
      {players.map((player) => (
        <li key={player.id}>
          <PlayerLink team={team} player={player} className="flex min-h-11 items-center gap-3 rounded-sm text-sm" linkClassName="hover:text-primary focus-visible:ring-inset focus-visible:ring-ring">
            <span className="w-6 shrink-0 text-right font-mono tabular-nums text-muted-foreground">{player.number ?? '–'}</span>
            <span className="min-w-0 flex-1 truncate">{player.name}</span>
            <Marks marks={marks.get(player.id)} className="shrink-0 text-muted-foreground" />
          </PlayerLink>
        </li>
      ))}
    </ul>
  )
}

function TeamLineup({ team, lineup, marks }: PlayersProps & { lineup?: Lineup }) {
  const { t } = useLocale()
  const rows = lineup ? formationRows(lineup) : null
  const used = lineup?.bench.filter((player) => player.subbedIn) ?? []
  const unused = lineup?.bench.filter((player) => !player.subbedIn) ?? []
  const group = (title: string, players: LineupPlayer[]) =>
    players.length ? (
      <div className="mt-4">
        <h3 className="border-b border-border/60 pb-1 text-xs font-semibold uppercase tracking-eyebrow text-muted-foreground">{title}</h3>
        <PlayerList players={players} team={team} marks={marks} />
      </div>
    ) : null
  return (
    <section className="stat-card" aria-label={team.name}>
      <div className="mb-3 flex items-center gap-2">
        <TeamCrest team={team} size={28} />
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{team.name}</h2>
        {lineup?.formation ? <span className="font-mono text-sm tabular-nums text-muted-foreground">{lineup.formation}</span> : null}
      </div>
      {!lineup ? (
        <p className="text-sm text-muted-foreground">{t('lineupMissing')}</p>
      ) : (
        <>
          {rows ? <Pitch rows={rows} team={team} marks={marks} /> : group(t('startingEleven'), lineup.starters)}
          {group(t('substitutes'), used)}
          {group(t('bench'), unused)}
        </>
      )}
    </section>
  )
}

export function MatchLineups({ match, details }: { match: Pick<Match, 'homeTeam' | 'awayTeam' | 'status'>; details: Pick<MatchDetails, 'lineups' | 'timeline'> }) {
  const { t } = useLocale()
  const { home, away } = details.lineups
  if (!home && !away) {
    return <EmptyState headingAs="h2" title={t('noLineups')} description={t(match.status === 'SCHEDULED' ? 'noLineupsYet' : 'noLineupsHint')} />
  }
  const marks = playerMarks(details.timeline)
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <TeamLineup team={match.homeTeam} lineup={home} marks={marks} />
      <TeamLineup team={match.awayTeam} lineup={away} marks={marks} />
    </div>
  )
}
