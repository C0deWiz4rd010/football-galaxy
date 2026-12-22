import { useLayoutEffect, useRef } from 'react'

import { Link } from 'react-router-dom'

import { useLocale } from '@/contexts/LocaleContext'
import { leagues } from '@/lib/leagues'
import { cn } from '@/lib/utils'
import type { LeagueId } from '@/services/types'

/** One tap to any other league; scrolls sideways where five names do not fit. */
export function LeagueSwitcher({ activeId }: { activeId: LeagueId }) {
  const { t } = useLocale()
  const listRef = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLElement>('[aria-current]')
    // Not scrollIntoView: that would also move the page.
    if (list && active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
  }, [activeId])

  return (
    <nav aria-label={t('leagueSwitcher')}>
      <ul ref={listRef} className="relative flex gap-1 overflow-x-auto rounded-lg border border-border/50 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {leagues.map((league) => {
          const active = league.id === activeId
          return (
            <li key={league.id} className="flex-1">
              <Link
                to={`/${league.id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-2 sm:px-3',
                  active
                    ? 'border-primary/60 bg-primary/10 font-semibold text-foreground'
                    : 'border-transparent font-medium text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
                )}
              >
                <img src={league.logo} alt="" width={20} height={20} decoding="async" className="size-5 shrink-0 rounded-xs bg-white/90 object-contain p-px" />
                <span className="sm:hidden" aria-hidden>
                  {league.abbreviation}
                </span>
                <span className="sr-only sm:not-sr-only">{league.name}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
