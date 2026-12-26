import type { MessageKey } from '@/i18n/de'
import { shiftDay } from '@/lib/matches'
import { currentLocaleTag } from '@/lib/utils'

/** Query string for a day; today has none, so the plain address always means today. Other parameters stay. */
export function searchForDay(params: URLSearchParams, day: string, today: string): string {
  const next = new URLSearchParams(params)
  if (day === today) next.delete('date')
  else next.set('date', day)
  return next.toString()
}

export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(currentLocaleTag(), options)
}

/** "Yesterday", "Today" or "Tomorrow", if the day is one of them. */
export function dayNameKey(day: string, today: string): MessageKey | undefined {
  if (day === today) return 'today'
  if (day === shiftDay(today, -1)) return 'yesterday'
  if (day === shiftDay(today, 1)) return 'tomorrow'
  return undefined
}
