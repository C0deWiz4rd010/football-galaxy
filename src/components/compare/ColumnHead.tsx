import type { ReactNode } from 'react'

import { X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { clubLines } from '@/components/charts/chartTheme'
import { useLocale } from '@/contexts/LocaleContext'

interface ColumnHeadProps {
  slot: number
  name: string
  detail?: string
  image?: ReactNode
  to?: string
  /** Shown in place of the numbers while there are none. */
  note?: ReactNode
  onRemove: () => void
}

/** Head of one column: who it is, the colour in the chart, and the way out. */
export function ColumnHead({ slot, name, detail, image, to, note, onRemove }: ColumnHeadProps) {
  const { t } = useLocale()
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('removeClub', { club: name })}
        className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" aria-hidden />
      </button>
      <span className="grid h-14 place-items-center">{image}</span>
      <span aria-hidden className="mt-1 h-1 w-8 rounded-full" style={{ background: clubLines[slot] }} />
      {to ? (
        <Link to={to} className="flex min-h-11 max-w-full items-center rounded-sm text-xs font-semibold sm:text-sm leading-tight hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="line-clamp-3 min-w-0 break-words">{name}</span>
        </Link>
      ) : (
        <span className="flex min-h-11 max-w-full items-center text-xs font-semibold sm:text-sm leading-tight">{name}</span>
      )}
      {detail ? <span className="w-full truncate text-xs text-muted-foreground">{detail}</span> : null}
      {note}
    </div>
  )
}
