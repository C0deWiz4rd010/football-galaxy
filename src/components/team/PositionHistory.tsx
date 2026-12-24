import { useMemo } from 'react'

import PositionChart from '@/components/league/PositionChart'
import { EmptyState } from '@/components/shared/EmptyState'
import { useLocale } from '@/contexts/LocaleContext'
import { seasonJourney } from '@/lib/seasonJourney'
import { formatDate } from '@/lib/utils'
import type { Match, Standing, Team } from '@/services/types'

/** The club's place after every round of the season. */
export function PositionHistory({ team, matches, standings }: { team: Team; matches?: Match[]; standings: Standing[] }) {
  const { t } = useLocale()
  const steps = useMemo(() => seasonJourney(standings, matches), [matches, standings])
  const places = steps?.flatMap((step) => step.table.find((row) => row.teamId === team.id)?.position ?? []) ?? []
  const summary = places.length ? t('positionSummary', { best: Math.min(...places), worst: Math.max(...places), now: places.at(-1)! }) : ''
  return (
    <section className="stat-card" aria-labelledby="position-history-heading">
      <h2 id="position-history-heading" className="text-lg font-semibold tracking-tight">{t('positionHistory')}</h2>
      {steps && places.length > 1 ? (
        <>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">{summary}</p>
          <PositionChart
            steps={steps}
            clubs={[team]}
            labels={steps.map((step) => (step.matchday ? `${t('matchday')} ${step.matchday}` : formatDate(step.end)))}
            description={`${t('positionHistory')}, ${team.name}: ${places.join(', ')}`}
          />
        </>
      ) : (
        <EmptyState title={t('noTrendYet')} description={t('chartNeedsMatches')} className="min-h-0 border-0 p-0" />
      )}
    </section>
  )
}
