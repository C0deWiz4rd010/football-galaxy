import { cn } from '@/lib/utils'
import { useLocale } from '@/contexts/LocaleContext'
import { formLabelKey, type FormLabel } from '@/lib/player-ratings'
import type { PlayerForm } from '@/lib/playerForm'

const toneByLabel: Record<FormLabel, string> = {
  'Top Form':
    'border-success/30 bg-success/15 text-success-fg',
  'In Form':
    'border-info/30 bg-info/15 text-info-fg',
  Steady:
    'border-warning/30 bg-warning/15 text-warning-fg',
  Cold:
    'border-danger/30 bg-danger/15 text-danger-fg',
}

interface FormBadgeProps {
  form: PlayerForm
  variant?: 'full' | 'label'
  className?: string
}

/** A player's form from the last five appearances as a chip (see `playerForm`). */
export function FormBadge({ form, variant = 'full', className }: FormBadgeProps) {
  const { t } = useLocale()
  const { score, label } = form
  const tone = toneByLabel[label]

  if (variant === 'label') {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full border px-2 py-0.5 text-2xs font-medium uppercase tracking-wide',
          tone,
          className,
        )}
      >
        {t(formLabelKey[label])}
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs font-medium',
        tone,
        className,
      )}
      title={`${t('formScoreAria', { score })} · ${t(formLabelKey[label])}`}
    >
      <span className="font-semibold tabular-nums">{score}</span>
      <span className="opacity-80">{t(formLabelKey[label])}</span>
    </span>
  )
}
