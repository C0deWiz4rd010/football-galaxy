import { useEffect, useRef, type ReactNode } from 'react'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { useLocale } from '@/contexts/LocaleContext'
import { isDayKey, shiftDay } from '@/lib/matches'
import { cn } from '@/lib/utils'

import { dayNameKey, formatDay, searchForDay } from './dayLinks'

/** Typing pauses this long before the page follows. */
const TYPING_PAUSE_MS = 600

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** Neighbouring days as links: each day has its own address and history entry. */
export function DateStrip({ day, today }: { day: string; today: string }) {
  const { t } = useLocale()
  const [params] = useSearchParams()

  const dayLink = (target: string, label: string, className: string, children: ReactNode, key?: string) => (
    <Link
      key={key}
      to={{ search: searchForDay(params, target, today) }}
      preventScrollReset
      aria-label={label}
      aria-current={target === day ? 'date' : undefined}
      className={cn('min-h-12 items-center justify-center rounded-md transition-colors hover:bg-foreground/5', focusRing, className)}
    >
      {children}
    </Link>
  )

  return (
    <nav aria-label={t('chooseDay')} className="surface-soft flex items-center rounded-lg">
      {dayLink(shiftDay(day, -1), t('previousDay'), 'flex w-11 shrink-0', <ChevronLeft className="size-4" aria-hidden />)}
      {[-3, -2, -1, 0, 1, 2, 3].map((offset) => {
        const target = shiftDay(day, offset)
        const nameKey = dayNameKey(target, today)
        const name = nameKey ? t(nameKey) : undefined
        const full = formatDay(target, { weekday: 'long', day: 'numeric', month: 'long' })
        return dayLink(
          target,
          name ? `${name}, ${full}` : full,
          cn(
            'min-w-0 flex-1 flex-col text-2xs sm:text-xs',
            Math.abs(offset) === 3 ? 'hidden md:flex' : 'flex',
            offset === 0 ? 'bg-foreground/8 font-semibold text-foreground ring-1 ring-inset ring-border' : 'text-muted-foreground',
          ),
          <>
            <span className="max-w-full truncate">{name ?? formatDay(target, { weekday: 'short' })}</span>
            <span className="tabular-nums">{formatDay(target, { day: '2-digit', month: '2-digit' })}</span>
          </>,
          target,
        )
      })}
      {dayLink(shiftDay(day, 1), t('nextDay'), 'flex w-11 shrink-0', <ChevronRight className="size-4" aria-hidden />)}
    </nav>
  )
}

/**
 * The browser's own calendar. Uncontrolled: while a date is typed the value is
 * incomplete, and a controlled field would throw those keystrokes away. Half a
 * date ("2" of "26") is already a valid day, so the page waits for a pause.
 */
export function DayPicker({ day, today }: { day: string; today: string }) {
  const { t } = useLocale()
  const [params, setParams] = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>()
  useEffect(() => {
    if (input.current && input.current.value !== day) input.current.value = day
  }, [day])
  // A pending date must not undo a navigation that happened in the meantime.
  useEffect(() => () => window.clearTimeout(timer.current), [params])

  const commit = (value: string) => {
    window.clearTimeout(timer.current)
    if (isDayKey(value) && value !== day) setParams(searchForDay(params, value, today), { preventScrollReset: true })
  }
  return (
    <input
      ref={input}
      type="date"
      defaultValue={day}
      aria-label={t('chooseDate')}
      onChange={(event) => {
        const { value } = event.target
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => commit(value), TYPING_PAUSE_MS)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit(event.currentTarget.value)
      }}
      onBlur={(event) => {
        commit(event.target.value)
        if (!isDayKey(event.target.value)) event.target.value = day
      }}
      // 16 px on phones: Safari zooms into smaller fields.
      className={cn('h-11 rounded-md border border-input bg-background px-3 text-base sm:text-sm', focusRing)}
    />
  )
}
