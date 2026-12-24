import { useLocale } from '@/contexts/LocaleContext'
import { cn } from '@/lib/utils'
import type { Match } from '@/services/types'

/** What the score of a cup match leaves out: the penalty shoot-out and the total of both legs. */
export function ScoreNote({ match: { shootout, cup }, className }: { match: Pick<Match, 'shootout' | 'cup'>; className?: string }) {
  const { t } = useLocale()
  const notes = [
    shootout && t('wcOnPenaltiesShort', { home: shootout.home, away: shootout.away }),
    cup?.aggregate && t('aggregateNote', { score: `${cup.aggregate.home}:${cup.aggregate.away}` }),
  ].filter(Boolean)
  if (!notes.length) return null
  return <span className={cn('whitespace-nowrap font-sans text-2xs font-normal tabular-nums text-muted-foreground', className)}>{notes.join(' · ')}</span>
}
