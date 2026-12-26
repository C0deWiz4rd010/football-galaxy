import { useMemo, useState } from 'react'

import { CircleCheck, CircleDashed, CircleX } from 'lucide-react'

import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { goalOutlook, type SeasonGoal, seasonGoals } from '@/lib/simulation'
import { tableZones } from '@/lib/tableZones'
import { cn } from '@/lib/utils'
import type { Match, Standing } from '@/services/types'

const goalLabel = { title: 'goalTitle', europe: 'goalEurope', survival: 'goalSurvival' } as const
const states = {
  safe: { icon: CircleCheck, label: 'outlookSafe', tone: 'text-success-fg' },
  impossible: { icon: CircleX, label: 'outlookImpossible', tone: 'text-danger-fg' },
  open: { icon: CircleDashed, label: 'outlookOpen', tone: 'text-foreground' },
} as const

/** What a club has reached, can still reach, or has missed, by points alone. */
export function ClubOutlook({ standings, matches }: { standings: Standing[]; matches: Match[] }) {
  const { t } = useLocale()
  const { teams: followed } = useFavorites()
  const [picked, setPicked] = useState<string>()
  const teamId = picked ?? standings.find((row) => followed.some((team) => team.id === row.team.id))?.team.id ?? standings[0]!.team.id
  const goals = useMemo<SeasonGoal[]>(() => {
    const zones = tableZones(standings)
    const byPlace = new Map(standings.map((row) => [row.position, zones.get(row.team.id)]))
    return seasonGoals(standings.length, (position) => byPlace.get(position))
  }, [standings])
  return (
    <section className="stat-card" aria-labelledby="outlook-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="outlook-heading" className="text-base font-semibold tracking-tight">{t('outlookHeading')}</h2>
        <select
          value={teamId}
          onChange={(event) => setPicked(event.target.value)}
          aria-label={t('chooseClub')}
          className="h-11 max-w-full rounded-full border border-border/60 bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {standings.map((row) => (
            <option key={row.team.id} value={row.team.id}>{row.team.name}</option>
          ))}
        </select>
      </div>
      <ul className="mt-2 divide-y divide-border/40">
        {goals.map((goal) => {
          const outlook = goalOutlook(standings, matches, teamId, goal.places)
          if (!outlook) return null
          const { icon: Icon, label, tone } = states[outlook.state]
          return (
            <li key={goal.key} className="flex gap-3 py-3 text-sm">
              <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', tone)} />
              <div>
                <p className="font-medium">{t(goalLabel[goal.key], { places: goal.places })}</p>
                <p className={cn('font-semibold', tone)}>{t(label)}</p>
                {outlook.state === 'open' ? (
                  <p className="text-muted-foreground">
                    {outlook.pointsNeeded === undefined ? t('outlookNeedsAll', { matches: outlook.remaining }) : t('outlookNeeds', { points: outlook.pointsNeeded, matches: outlook.remaining })}
                  </p>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-muted-foreground">{t('outlookHint')}</p>
    </section>
  )
}
