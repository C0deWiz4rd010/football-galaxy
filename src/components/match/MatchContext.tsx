import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react'
import { Link } from 'react-router-dom'

import { FormDots } from '@/components/shared/FormDots'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import type { TableChange } from '@/lib/tableImpact'
import { cn, formatDate } from '@/lib/utils'
import type { Match, Meeting, Standing, Club } from '@/services/types'

/** Place, points and last results of both clubs before the match. */
export function FormGuide({ match, standings }: { match: Match; standings: Standing[] }) {
  const { t } = useLocale()
  const row = (team: Club) => {
    const standing = standings.find((item) => item.team.id === team.id)
    return (
      <li key={team.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
        <TeamCrest team={team} size={28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{team.name}</span>
          <span className="block text-xs tabular-nums text-muted-foreground">
            {standing ? t('standingShort', { position: standing.position, points: standing.points }) : t('noTableContext')}
          </span>
        </span>
        {standing?.form.length ? <FormDots form={standing.form} /> : null}
      </li>
    )
  }
  return (
    <section className="stat-card" aria-labelledby="form-heading">
      <h2 id="form-heading" className="text-lg font-semibold tracking-tight">{t('recentForm')}</h2>
      <ul className="divide-y divide-border/50">
        {row(match.homeTeam)}
        {row(match.awayTeam)}
      </ul>
    </section>
  )
}

function ImpactRow({ team, change: { before, after } }: { team: Club; change: TableChange }) {
  const { t } = useLocale()
  const places = before.position - after.position
  const Icon = places > 0 ? ArrowUp : places < 0 ? ArrowDown : ArrowRight
  return (
    <li className="flex items-center gap-3 py-2.5">
      <TeamCrest team={team} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{team.name}</span>
        <span className="block text-xs tabular-nums text-muted-foreground">{t('impactPoints', { before: before.points, after: after.points })}</span>
      </span>
      <span className={cn('inline-flex items-center gap-1 text-sm font-semibold tabular-nums', places > 0 ? 'text-success-fg' : places < 0 ? 'text-danger-fg' : 'text-muted-foreground')}>
        <Icon className="size-4" aria-hidden />
        {places ? t('impactMoved', { before: before.position, after: after.position }) : t('impactStayed', { position: after.position })}
      </span>
    </li>
  )
}

export function TableImpact({ match, impact }: { match: Match; impact: { home: TableChange; away: TableChange } }) {
  const { t } = useLocale()
  return (
    <section className="stat-card" aria-labelledby="impact-heading">
      <h2 id="impact-heading" className="text-lg font-semibold tracking-tight">{t('impactHeading')}</h2>
      <p className="text-xs text-muted-foreground">{t(match.status === 'LIVE' ? 'impactLiveHint' : 'impactHint')}</p>
      <ul className="mt-1 divide-y divide-border/50">
        <ImpactRow team={match.homeTeam} change={impact.home} />
        <ImpactRow team={match.awayTeam} change={impact.away} />
      </ul>
    </section>
  )
}

/** Earlier matches of the two clubs, any season; `inSeason` finds those with a page of their own. */
export function Meetings({ match, meetings, inSeason }: { match: Match; meetings: Meeting[]; inSeason: (id: string) => string | undefined }) {
  const { t } = useLocale()
  const goals = (meeting: Meeting, teamId: string) => (meeting.homeTeam.id === teamId ? [meeting.homeScore, meeting.awayScore] : [meeting.awayScore, meeting.homeScore]) as [number, number]
  const wins = (teamId: string) => meetings.filter((meeting) => goals(meeting, teamId)[0] > goals(meeting, teamId)[1]).length
  const home = wins(match.homeTeam.id)
  const away = wins(match.awayTeam.id)
  return (
    <section className="stat-card" aria-labelledby="meetings-heading">
      <h2 id="meetings-heading" className="text-lg font-semibold tracking-tight">{t('meetings')}</h2>
      {meetings.length ? (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {([[match.homeTeam.shortName, home], [t('draws'), meetings.length - home - away], [match.awayTeam.shortName, away]] as const).map(([label, count], index) => (
              <div key={index} className="surface-soft flex flex-col-reverse rounded-md px-2 py-2">
                <dt className="truncate text-xs text-muted-foreground">{index === 1 ? label : t('winsOf', { team: label })}</dt>
                <dd className="font-mono text-xl font-bold tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-2 divide-y divide-border/50">
            {meetings.map((meeting) => {
              const path = inSeason(meeting.id)
              const content = (
                <>
                  <span className="block text-xs text-muted-foreground">{[formatDate(meeting.utcDate), meeting.competition].filter(Boolean).join(' · ')}</span>
                  <span className="block font-medium">
                    {meeting.homeTeam.shortName} <span className="font-mono font-bold tabular-nums">{`${meeting.homeScore}:${meeting.awayScore}`}</span> {meeting.awayTeam.shortName}
                  </span>
                </>
              )
              return (
                <li key={meeting.id} className="py-2 text-sm">
                  {path ? <Link to={path} className="block min-h-11 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{content}</Link> : content}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{t('noMeetings')}</p>
      )}
    </section>
  )
}
