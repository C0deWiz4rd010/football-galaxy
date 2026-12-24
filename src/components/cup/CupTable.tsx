import { Link } from 'react-router-dom'

import { signed } from '@/components/league/tableStyles'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { clubPath } from '@/lib/matchPath'
import { cn } from '@/lib/utils'
import type { CupStanding, CupZone } from '@/services/types'

const ZONES: Array<{ zone: CupZone; bar: string; label: MessageKey }> = [
  { zone: 'last16', bar: 'bg-zone-ucl', label: 'cupZoneLast16' },
  { zone: 'seeded', bar: 'bg-zone-uecl', label: 'cupZoneSeeded' },
  { zone: 'unseeded', bar: 'bg-zone-uel', label: 'cupZoneUnseeded' },
  { zone: 'out', bar: 'bg-zone-rel', label: 'cupZoneOut' },
]
const zoneOf = (row: CupStanding) => ZONES.find(({ zone }) => zone === row.zone)

const number = 'px-1 py-2 text-right sm:px-2'
/** Columns a phone has no room for. */
const wide = cn(number, 'hidden sm:table-cell')

function Row({ row, marked }: { row: CupStanding; marked: boolean }) {
  const { t } = useLocale()
  const { club } = row
  const zone = zoneOf(row)
  const path = clubPath(club)
  const name = (
    <>
      <TeamCrest team={club} size={22} />
      <span className="truncate">{club.name}</span>
    </>
  )
  return (
    <tr className={cn(marked && 'bg-primary/12')}>
      <td className="relative w-9 pl-3 text-muted-foreground">
        {zone ? <span aria-hidden className={cn('absolute inset-y-1 left-0 w-[3px] rounded-full', zone.bar)} /> : null}
        {row.position}
        {zone ? <span className="sr-only">, {t(zone.label)}</span> : null}
      </td>
      <th scope="row" className="w-full max-w-0 px-1.5 text-left font-medium">
        {path ? (
          <Link to={path} className="flex min-h-11 items-center gap-2 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            {name}
          </Link>
        ) : (
          <span className="flex min-h-11 items-center gap-2">{name}</span>
        )}
      </th>
      <td className={number}>{row.played}</td>
      <td className={wide}>{row.won}</td>
      <td className={wide}>{row.drawn}</td>
      <td className={wide}>{row.lost}</td>
      <td className={wide}>
        {row.goalsFor}:{row.goalsAgainst}
      </td>
      <td className={number}>{signed(row.goalDifference)}</td>
      <td className={cn(number, 'font-bold')}>{row.points}</td>
      <td className="w-11">
        {club.leagueId ? <FavoriteStar kind="team" entry={{ id: club.id, leagueId: club.leagueId, name: club.name, image: club.crest }} /> : null}
      </td>
    </tr>
  )
}

/** The league phase: one table of 36 clubs with the places that lead on. */
export function CupTable({ standings, title, marked }: { standings: CupStanding[]; title: string; marked?: ReadonlySet<string> }) {
  const { t } = useLocale()
  const present = ZONES.filter(({ zone }) => standings.some((row) => row.zone === zone))
  return (
    <section className="stat-card" aria-labelledby="cup-table-heading">
      <h2 id="cup-table-heading" className="mb-3 text-lg font-semibold tracking-tight">
        {title}
      </h2>
      <table className="w-full text-sm tabular-nums">
        <thead className="border-b border-border/50 text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="py-2 pl-3 text-left font-medium">{t('posShort')}</th>
            <th scope="col" className="px-1.5 py-2 text-left font-medium">{t('team')}</th>
            <th scope="col" className={cn(number, 'font-medium')}>{t('playedShort')}</th>
            <th scope="col" className={cn(wide, 'font-medium')}>{t('winsShort')}</th>
            <th scope="col" className={cn(wide, 'font-medium')}>{t('drawsShort')}</th>
            <th scope="col" className={cn(wide, 'font-medium')}>{t('lossesShort')}</th>
            <th scope="col" className={cn(wide, 'font-medium')}>{t('goalsColHeader')}</th>
            <th scope="col" className={cn(number, 'font-medium')}>{t('gdShort')}</th>
            <th scope="col" className={cn(number, 'font-medium')}>{t('pointsShort')}</th>
            <td />
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {standings.map((row) => (
            <Row key={row.club.id} row={row} marked={marked?.has(row.club.id) ?? false} />
          ))}
        </tbody>
      </table>
      <div className="mt-3 space-y-2 text-xs text-muted-foreground">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {present.map(({ zone, bar, label }) => (
            <li key={zone} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={cn('h-3 w-[3px] rounded-full', bar)} />
              {t(label)}
            </li>
          ))}
        </ul>
        <p>{t('clubsWithoutPage')}</p>
      </div>
    </section>
  )
}
