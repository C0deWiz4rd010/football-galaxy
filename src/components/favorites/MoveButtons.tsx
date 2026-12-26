import { useLayoutEffect, useRef } from 'react'

import { ChevronDown, ChevronUp } from 'lucide-react'

import { useLocale } from '@/contexts/LocaleContext'
import { cn } from '@/lib/utils'

interface MoveButtonsProps {
  name: string
  /** Place of the entry in its list, from 0. */
  index: number
  total: number
  onMove: (by: -1 | 1) => void
  className?: string
}

const buttonClass =
  'fg-press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30'

/** Changes an entry's place in its list; the list announces the new place. */
export function MoveButtons({ name, index, total, onMove, className }: MoveButtonsProps) {
  const { t } = useLocale()
  const up = useRef<HTMLButtonElement>(null)
  const down = useRef<HTMLButtonElement>(null)
  const moved = useRef<-1 | 1 | null>(null)

  // Moving the row in the DOM, or reaching the end of the list, drops the
  // focus: put it back on the same entry.
  useLayoutEffect(() => {
    if (!moved.current) return
    const [used, other] = moved.current === -1 ? [up.current, down.current] : [down.current, up.current]
    moved.current = null
    ;(used?.disabled ? other : used)?.focus()
  }, [index])

  const move = (by: -1 | 1) => {
    moved.current = by
    onMove(by)
  }

  return (
    <div className={cn('flex shrink-0', className)}>
      <button ref={up} type="button" disabled={index === 0} aria-label={t('moveEntryUp', { name })} onClick={() => move(-1)} className={buttonClass}>
        <ChevronUp className="size-4" aria-hidden />
      </button>
      <button ref={down} type="button" disabled={index >= total - 1} aria-label={t('moveEntryDown', { name })} onClick={() => move(1)} className={buttonClass}>
        <ChevronDown className="size-4" aria-hidden />
      </button>
    </div>
  )
}
