import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { AssetImage } from '@/components/shared/AssetImage'
import { useLocale } from '@/contexts/LocaleContext'
import { getCrestSources, getPlayerPhotoSources } from '@/lib/assetSources'
import { readableTextOn } from '@/lib/color'
import { countryName } from '@/lib/countries'
import { positionLabelKey } from '@/lib/positions'
import { createPlayerAvatar, createTeamCrest, initialsFromName } from '@/lib/visualAssets'
import type { Player, Team } from '@/services/types'

export function PlayerHeader({ player, team, action, backButton }: { player: Player; team?: Team; action?: React.ReactNode; backButton?: React.ReactNode }) {
  const { t, locale } = useLocale()
  const playerFallback = createPlayerAvatar(initialsFromName(player.name), team?.primaryColor)
  return (
    <section className="stat-card relative p-4">
      {backButton ? <div className="mb-3">{backButton}</div> : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
      <AssetImage src={player.photo} fallbackSrc={[...getPlayerPhotoSources(player), playerFallback]} alt={player.name} width={96} height={96} priority className="h-24 w-24 rounded-lg object-cover ring-2" style={{ "--tw-ring-color": team?.primaryColor ?? "hsl(var(--primary))" } as React.CSSProperties} />
        <div className="min-w-0 flex-1 sm:min-w-64">
          <div className="flex items-center gap-2">
            {player.number ? (
              <span
                className="rounded-md px-2.5 py-1 font-mono text-xl font-bold"
                style={{ backgroundColor: team?.primaryColor ?? '#18181b', color: readableTextOn(team?.primaryColor ?? '#18181b') }}
              >
                {player.number}
              </span>
            ) : null}
            <Badge>{t(positionLabelKey[player.position])}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{player.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <img src={player.flag} alt="" className="h-4 w-6 rounded-xs object-cover" loading="lazy" />
            <span>
              {[
                countryName(player.nationality, locale),
                player.age ? t('ageYears', { age: player.age }) : null,
                player.heightCm ? `${player.heightCm} cm` : null,
                player.weightKg ? `${player.weightKg} kg` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </p>
          {team ? (
            <Link
              to={`/${team.leagueId}/team/${team.id}`}
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-primary"
            >
              <AssetImage src={team.crest} fallbackSrc={[...getCrestSources(team), createTeamCrest(team.shortName, team.primaryColor, team.secondaryColor, 0)]} alt="" className="h-8 w-8 rounded object-contain" loading="lazy" />
              <span>{team.name}</span>
            </Link>
          ) : (
            // The club arrives a moment later: keep its line free.
            <div className="mt-2 h-11" aria-hidden />
          )}
        </div>
        {action}
      </div>
    </section>
  )
}
