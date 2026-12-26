import { Link } from 'react-router-dom'

import { FormDots } from '@/components/shared/FormDots'
import { EmptyState } from '@/components/shared/EmptyState'
import { useLocale } from '@/contexts/LocaleContext'
import type { Standing } from '@/services/types'

const formPoints = (standing: Standing) => standing.form.slice(-5).reduce((sum, { result }) => sum + (result === 'W' ? 3 : result === 'D' ? 1 : 0), 0)

/** The six clubs with the most points from their last five matches. */
export function FormTableCard({ standings }: { standings: Standing[] }) {
  const { t } = useLocale()

  const ranked = standings.filter((row) => row.form.length).sort((a, b) => formPoints(b) - formPoints(a) || a.position - b.position)

  if (ranked.length === 0) {
    return (
      <section className="stat-card">
        <EmptyState
          title={t('noFormTrends')}
          description={t('noFormTrendsHint')}
          className="min-h-0 border-0 p-0"
        />
      </section>
    )
  }

  return (
    <section className="stat-card">
      <div className="mb-3">
        <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">
          {t('recentMomentum')}
        </p>
        <h2 className="mt-1 text-base font-semibold tracking-tight">{t('formTable')}</h2>
      </div>
      <div className="space-y-2">
        {ranked.slice(0, 6).map((standing) => (
          <div key={standing.id} className="interactive-card surface-soft relative flex items-center justify-between gap-3 rounded-md px-3 py-2.5 focus-within:ring-2 focus-within:ring-ring hover:border-border/70 hover:bg-background/60">
            <div className="min-w-0">
              <Link to={`/${standing.leagueId}/team/${standing.team.id}`} className="block truncate text-sm font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
                {standing.team.name}
              </Link>
              <span className="text-xs text-muted-foreground">{t('positionOf', { position: standing.position })}</span>
            </div>
            <span className="flex shrink-0 items-center gap-3">
              <FormDots form={standing.form} leagueId={standing.leagueId} />
              <span className="w-16 whitespace-nowrap text-right font-mono text-sm font-bold tabular-nums">
                {formPoints(standing)} {t('pointsShort')}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
