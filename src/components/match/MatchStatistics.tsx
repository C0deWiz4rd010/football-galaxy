import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { cn, currentLocaleTag } from '@/lib/utils'
import type { Match, MatchStatName, MatchStats } from '@/services/types'

const LABEL: Record<MatchStatName, MessageKey> = {
  possession: 'statPossession',
  shots: 'statShots',
  shotsOnTarget: 'statShotsOnTarget',
  passes: 'statPasses',
  accuratePasses: 'statAccuratePasses',
  corners: 'statCorners',
  fouls: 'statFouls',
  offsides: 'statOffsides',
  saves: 'statSaves',
}

/**
 * Both sides grow from the middle, home to the left: the side tells the clubs
 * apart, the colour only supports it. Lengths are shares of both values.
 */
function StatRow({ name, home, away }: { name: MatchStatName; home: number; away: number }) {
  const { t } = useLocale()
  const format = (value: number) => `${value.toLocaleString(currentLocaleTag())}${name === 'possession' ? ' %' : ''}`
  const total = home + away
  const bar = (value: number, side: 'home' | 'away') => (
    <div className={cn('flex h-2 flex-1 rounded-sm bg-foreground/8', side === 'home' && 'justify-end')}>
      <div className={cn('h-full', side === 'home' ? 'rounded-l-xs bg-primary' : 'rounded-r-xs bg-info')} style={{ width: total ? `${(value / total) * 100}%` : 0 }} />
    </div>
  )
  const value = (own: number, other: number) => <td className={cn('w-16 pb-1 text-sm tabular-nums', own > other ? 'font-bold' : 'text-muted-foreground', 'first:text-left last:text-right')}>{format(own)}</td>
  return (
    <tbody>
      <tr>
        {value(home, away)}
        <th scope="row" className="pb-1 text-center text-sm font-medium">{t(LABEL[name])}</th>
        {value(away, home)}
      </tr>
      <tr aria-hidden>
        <td colSpan={3} className="pb-4">
          <div className="flex gap-0.5">
            {bar(home, 'home')}
            {bar(away, 'away')}
          </div>
        </td>
      </tr>
    </tbody>
  )
}

export function MatchStatistics({ match, stats }: { match: Pick<Match, 'homeTeam' | 'awayTeam' | 'status'>; stats?: MatchStats }) {
  const { t } = useLocale()
  const names = (Object.keys(LABEL) as MatchStatName[]).filter((name) => stats?.[name])
  if (!stats || !names.length) {
    return <EmptyState headingAs="h2" title={t('noStats')} description={t(match.status === 'SCHEDULED' ? 'noStatsYet' : 'noStatsHint')} />
  }
  return (
    <section className="stat-card mx-auto max-w-3xl" aria-labelledby="stats-heading">
      <h2 id="stats-heading" className="mb-3 text-lg font-semibold tracking-tight">{t('statsHeading')}</h2>
      <table className="w-full table-fixed">
        <thead>
          <tr className="text-sm">
            <th scope="col" className="w-[28%] pb-4 text-left font-semibold">
              <span className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-xs bg-primary" aria-hidden />
                <TeamCrest team={match.homeTeam} size={22} />
                <span className="truncate">{match.homeTeam.shortName}</span>
              </span>
            </th>
            <td />
            <th scope="col" className="w-[28%] pb-4 font-semibold">
              <span className="flex items-center justify-end gap-2">
                <span className="truncate">{match.awayTeam.shortName}</span>
                <TeamCrest team={match.awayTeam} size={22} />
                <span className="size-2.5 shrink-0 rounded-xs bg-info" aria-hidden />
              </span>
            </th>
          </tr>
        </thead>
        {names.map((name) => (
          <StatRow key={name} name={name} {...stats[name]!} />
        ))}
      </table>
    </section>
  )
}
