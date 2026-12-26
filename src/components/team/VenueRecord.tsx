import { useMemo } from 'react'

import { EmptyState } from '@/components/shared/EmptyState'
import { useLocale } from '@/contexts/LocaleContext'
import { clubResults, recordOf } from '@/lib/clubRecord'
import { availableScopes, scopedStandings } from '@/lib/tableScopes'
import { formatNumber } from '@/lib/utils'
import type { Match, Standing } from '@/services/types'

const VENUES = ['home', 'away'] as const

/** What the club gathers at home and away, with its place in the home and away tables. */
export function VenueRecord({ teamId, matches, standings }: { teamId: string; matches?: Match[]; standings: Standing[] }) {
  const { t } = useLocale()
  const rows = useMemo(() => {
    const ranked = Boolean(matches) && availableScopes(standings, matches).includes('home')
    return VENUES.map((venue) => ({
      venue,
      record: recordOf(clubResults(matches ?? [], teamId, venue)),
      position: ranked ? scopedStandings(standings, matches!, venue).find((row) => row.team.id === teamId)?.position : undefined,
    }))
  }, [matches, standings, teamId])
  const cell = 'px-1.5 py-3 text-right tabular-nums'
  const perMatch = (points: number, played: number) => (played ? formatNumber(points / played, 2) : '–')
  return (
    <section className="stat-card" aria-labelledby="venue-heading">
      <h2 id="venue-heading" className="text-lg font-semibold tracking-tight">{t('venueHeading')}</h2>
      {rows.some((row) => row.record.played) ? (
        <table className="mt-2 w-full text-sm">
          <thead className="border-b border-border/50 text-xs text-muted-foreground">
            <tr>
              <td />
              <th scope="col" className={cell}>{t('playedShort')}</th>
              <th scope="col" className={cell}>{t('resultW')}</th>
              <th scope="col" className={cell}>{t('resultD')}</th>
              <th scope="col" className={cell}>{t('resultL')}</th>
              <th scope="col" className={cell}>{t('goals')}</th>
              <th scope="col" className={cell}>{t('pointsPerMatchShort')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {rows.map(({ venue, record, position }) => (
              <tr key={venue}>
                <th scope="row" className="py-2 text-left font-medium">
                  {t(venue === 'home' ? 'scopeHome' : 'scopeAway')}
                  {position ? <span className="block text-xs font-normal text-muted-foreground">{t('positionOf', { position })}</span> : null}
                </th>
                <td className={cell}>{record.played}</td>
                <td className={cell}>{record.won}</td>
                <td className={cell}>{record.drawn}</td>
                <td className={cell}>{record.lost}</td>
                <td className={cell}>{`${record.goalsFor}:${record.goalsAgainst}`}</td>
                <td className={`${cell} font-bold`}>{perMatch(record.points, record.played)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <EmptyState title={t('noTrendYet')} description={t('chartNeedsMatches')} className="min-h-0 border-0 p-0" />
      )}
    </section>
  )
}
