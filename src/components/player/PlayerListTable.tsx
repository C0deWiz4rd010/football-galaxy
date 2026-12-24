import { Link } from 'react-router-dom'

import { AssetImage } from '@/components/shared/AssetImage'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { useLocale } from '@/contexts/LocaleContext'
import { getLeague } from '@/lib/leagues'
import { cn } from '@/lib/utils'
import { createPlayerAvatar, initialsFromName } from '@/lib/visualAssets'
import type { LeaguePlayer } from '@/services/types'

/** Players as dense rows, to compare many at a glance. */
export function PlayerListTable({ players }: { players: LeaguePlayer[] }) {
  const { t } = useLocale()
  const head = 'px-1.5 py-2 text-right font-medium sm:px-3'
  const cell = 'px-1.5 text-right tabular-nums sm:px-3'
  return (
    <div className="stat-card p-2 sm:p-3">
      <table className="w-full text-sm">
        <caption className="sr-only">{t('playersExplorer')}</caption>
        <thead className="border-b border-border/50 text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-9 py-2 text-right font-medium">#</th>
            <th scope="col" className="px-2 py-2 text-left font-medium">{t('colPlayer')}</th>
            <th scope="col" className={head}>{t('goals')}</th>
            <th scope="col" className={head}><abbr title={t('assists')} className="no-underline">{t('colAssists')}</abbr></th>
            <th scope="col" className={cn(head, 'hidden sm:table-cell')}><abbr title={t('sortContributions')} className="no-underline">{t('goalContributions')}</abbr></th>
            <th scope="col" className={head}><abbr title={t('appearances')} className="no-underline">{t('colApps')}</abbr></th>
            <td className="w-11" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {players.map(({ player, team }, index) => {
            const league = getLeague(player.leagueId)
            return (
              <tr key={player.id} className="relative focus-within:bg-foreground/5 hover:bg-foreground/5">
                <td className="text-right font-mono text-xs text-muted-foreground">{index + 1}</td>
                <td className="w-full max-w-0 px-2">
                  <Link
                    to={`/${player.leagueId}/player/${player.id}`}
                    className="flex min-h-12 items-center gap-2.5 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                  >
                    <AssetImage
                      src={player.photo}
                      fallbackSrc={[...(player.photoSources ?? []), createPlayerAvatar(initialsFromName(player.name), team.primaryColor ?? league.color)]}
                      alt=""
                      className="size-8 shrink-0 rounded-full bg-muted object-cover"
                      loading="lazy"
                    />
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words font-medium leading-tight sm:line-clamp-1">{player.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{team.name} · {league.abbreviation}</span>
                    </span>
                  </Link>
                </td>
                <td className={cn(cell, 'font-bold')}>{player.goals}</td>
                <td className={cell}>{player.assists}</td>
                <td className={cn(cell, 'hidden sm:table-cell')}>{player.goals + player.assists}</td>
                <td className={cn(cell, 'text-muted-foreground')}>{player.appearances}</td>
                <td>
                  <FavoriteStar kind="player" entry={{ id: player.id, leagueId: player.leagueId, name: player.name, image: player.photo }} className="relative z-sticky" />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
