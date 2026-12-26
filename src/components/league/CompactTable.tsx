import { useMemo, useRef } from 'react'

import { Movement } from '@/components/league/LeagueTable'
import { signed, zoneBar } from '@/components/league/tableStyles'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import { useFlip } from '@/hooks/useFlip'
import type { TableRow } from '@/lib/buildTable'
import { tableZones } from '@/lib/tableZones'
import { cn } from '@/lib/utils'
import type { Standing } from '@/services/types'

/** A calculated table (time travel, simulation): rows glide when places change. */
export function CompactTable({ caption, rows, standings, before, marked, zones = false }: { caption: string; rows: TableRow[]; standings: Standing[]; before?: TableRow[]; marked?: ReadonlySet<string>; zones?: boolean }) {
  const { t } = useLocale()
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  useFlip(bodyRef, rows.map((row) => row.teamId).join())
  const teams = useMemo(() => new Map(standings.map((row) => [row.team.id, row.team])), [standings])
  const zoneAt = useMemo(() => {
    const byClub = tableZones(standings)
    return new Map(standings.map((row) => [row.position, byClub.get(row.team.id)]))
  }, [standings])
  const placeBefore = new Map(before?.map((row) => [row.teamId, row.position]))
  const head = 'px-1.5 py-2 text-right font-medium'
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-border/50 text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-12 py-2 pl-2.5 text-left font-medium">{t('posShort')}</th>
          <th scope="col" className="px-1.5 py-2 text-left font-medium">{t('team')}</th>
          <th scope="col" className={head}>{t('playedShort')}</th>
          <th scope="col" className={head}>{t('gdShort')}</th>
          <th scope="col" className={head}>{t('pointsShort')}</th>
        </tr>
      </thead>
      <tbody ref={bodyRef} className="divide-y divide-border/40">
        {rows.map((row) => {
          const team = teams.get(row.teamId)
          const zone = zones ? zoneAt.get(row.position) : undefined
          if (!team) return null
          return (
            <tr key={row.teamId} data-flip={row.teamId} className={cn(marked?.has(row.teamId) && 'bg-primary/12')}>
              <td className="relative h-10 pl-2.5">
                {zone ? <span aria-hidden className={cn('absolute inset-y-1 left-0 w-[3px] rounded-full', zoneBar[zone])} /> : null}
                <span className="inline-flex items-center gap-1">
                  {row.position}
                  <Movement places={(placeBefore.get(row.teamId) ?? row.position) - row.position} />
                </span>
              </td>
              <td className="w-full max-w-0 px-1.5">
                <span className="flex items-center gap-2 font-medium">
                  <TeamCrest team={team} size={20} />
                  <span className="truncate">{team.name}</span>
                </span>
              </td>
              <td className="px-1.5 text-right">{row.played}</td>
              <td className="px-1.5 text-right">{signed(row.goalDifference)}</td>
              <td className="px-1.5 text-right font-bold">{row.points}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
