import { AssetImage } from '@/components/shared/AssetImage'
import { getCrestSources } from '@/lib/assetSources'
import { cn } from '@/lib/utils'
import { createTeamCrest } from '@/lib/visualAssets'
import type { Club } from '@/services/types'

/** Decorative club crest with its fallback chain; the club's name stands beside it. */
export function TeamCrest({ team, size, priority, className }: { team: Club; size: number; priority?: boolean; className?: string }) {
  return (
    <AssetImage
      src={team.crest}
      fallbackSrc={[...getCrestSources(team), createTeamCrest(team.shortName, team.primaryColor, team.secondaryColor)]}
      alt=""
      width={size}
      height={size}
      priority={priority}
      style={{ width: size, height: size }}
      className={cn('shrink-0 object-contain', className)}
    />
  )
}
