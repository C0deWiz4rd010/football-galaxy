import { AlertCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { getCompetition } from '@/lib/competitions'
import type { CompetitionId } from '@/services/types'

export function FailedLeagues({ leagueIds, onRetry }: { leagueIds: CompetitionId[]; onRetry: () => void }) {
  const { t } = useLocale()
  if (!leagueIds.length) return null
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning-fg">
      <AlertCircle className="size-4 shrink-0" aria-hidden />
      <p className="flex-1">{t('someLeaguesUnavailable', { leagues: leagueIds.map((id) => getCompetition(id).name).join(', ') })}</p>
      <Button variant="outline" className="h-11 text-foreground" onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  )
}
