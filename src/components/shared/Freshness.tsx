import { RefreshCw } from 'lucide-react'

import { DataSourceBadge } from '@/components/shared/DataSourceBadge'
import { useLocale } from '@/contexts/LocaleContext'
import { useIsOnline } from '@/hooks/useIsOnline'
import { useNow } from '@/hooks/useNow'
import { cn, formatDateTime, formatRelativeTime } from '@/lib/utils'

/** Data younger than this counts as current; older reads "as of <time>". */
const FRESH_MS = 5 * 60_000

interface FreshnessProps {
  /** When the data left the provider: epoch ms or ISO. */
  fetchedAt: number | string | undefined
  source?: string
  /** The proxy answered with its stored copy because the provider failed. */
  servedStale?: boolean
  /** Shown instead of "up to date", e.g. "3 live". */
  liveLabel?: string
  isFetching?: boolean
  onRefresh?: () => void
  className?: string
}

/**
 * How old the numbers on this page are, where they come from, and a button to
 * reload them. The age counts from the provider, not from the last request, so
 * a cached or offline copy never looks fresh.
 */
export function Freshness({ fetchedAt, source, servedStale, liveLabel, isFetching, onRefresh, className }: FreshnessProps) {
  const { t } = useLocale()
  const online = useIsOnline()
  const now = useNow(10_000)
  const at = fetchedAt === undefined ? Number.NaN : new Date(fetchedAt).getTime()
  if (!Number.isFinite(at)) return null

  const current = online && !servedStale && now - at < FRESH_MS
  const label = !online
    ? t('freshnessOffline')
    : servedStale
      ? t('freshSavedCopy')
      : current
        ? (liveLabel ?? t('freshCurrent'))
        : t('freshAsOf', { time: formatDateTime(new Date(at).toISOString()) })
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground', className)}>
      <DataSourceBadge freshness={!online || servedStale ? 'offline' : current ? 'live' : 'official'} label={label} />
      <span>
        {t('updated')} {formatRelativeTime(at, now)}
        {source ? ` · ${source}` : null}
      </span>
      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={!online}
          aria-label={t('refresh')}
          title={t('refresh')}
          className="-my-2 inline-flex size-11 items-center justify-center rounded-full hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
        >
          <RefreshCw className={cn('size-4', isFetching && 'animate-spin motion-reduce:animate-none')} aria-hidden />
        </button>
      ) : null}
    </div>
  )
}
