import type { ReactNode } from 'react'

import { Link } from 'react-router-dom'

import { useLocale } from '@/contexts/LocaleContext'
import { matchPath } from '@/lib/matchPath'
import { cn } from '@/lib/utils'
import type { Match } from '@/services/types'

/**
 * Leads to the match centre and covers the whole row, which must be
 * `relative`; other controls of the row need `relative z-sticky`. `text` is
 * what the link shows (score or time). Plain content for matches without a page.
 */
export function MatchLink({ match, text, className, children }: { match: Match; text: string; className?: string; children: ReactNode }) {
  const { t } = useLocale()
  const path = matchPath(match)
  if (!path) return <div className={className}>{children}</div>
  return (
    <Link
      to={path}
      aria-label={t('openMatch', { home: match.homeTeam.name, away: match.awayTeam.name, text })}
      className={cn(
        'focus-visible:outline-none after:absolute after:inset-0 after:rounded-md after:transition-colors hover:after:bg-foreground/4 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring',
        className,
      )}
    >
      {children}
    </Link>
  )
}
