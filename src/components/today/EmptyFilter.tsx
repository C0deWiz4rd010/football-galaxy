import { AlertCircle, CircleCheck, RadioTower, Star } from 'lucide-react'

import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { firstKickoff, type TodayFilter } from '@/lib/today'
import { formatDateTime } from '@/lib/utils'
import type { Match } from '@/services/types'

interface EmptyFilterProps {
  filter: Exclude<TodayFilter, 'all'>
  /** All matches of the day. */
  matches: Match[]
  followsAny: boolean
  /** A followed club or match belongs to a league that could not be loaded. */
  followedMissing: boolean
  /** Some league could not be loaded, so "none" would be a guess. */
  incomplete: boolean
  onShowAll: () => void
}

/** The day has matches, but none for the chosen filter: says why and what comes next. */
export function EmptyFilter({ filter, matches, followsAny, followedMissing, incomplete, onShowAll }: EmptyFilterProps) {
  const { t } = useLocale()
  const next = firstKickoff(matches)
  const unknown = { icon: AlertCircle, title: t('filterIncomplete'), description: t('filterIncompleteHint') }
  const content = {
    live: incomplete ? unknown : {
      icon: RadioTower,
      title: t('noLiveMatch'),
      description: next
        ? t('nextKickoff', { time: formatDateTime(next.utcDate), home: next.homeTeam.name, away: next.awayTeam.name })
        : t(matches.some((match) => match.status === 'SCHEDULED') ? 'kickoffTimesOpen' : 'noKickoffLeft'),
    },
    finished: incomplete ? unknown : { icon: CircleCheck, title: t('noFinishedMatch'), description: t('noFinishedMatchHint') },
    favorites: followedMissing
      ? { icon: AlertCircle, title: t('favoritesMissing'), description: t('favoritesMissingHint') }
      : { icon: Star, title: t('noFavoriteMatch'), description: t(followsAny ? 'noFavoriteMatchHint' : 'noFollowedYetHint') },
  }[filter]
  return (
    <div className="space-y-3 text-center">
      <EmptyState {...content} headingAs="h2" />
      <Button variant="outline" className="h-11" onClick={onShowAll}>
        {t('showAllMatches')}
      </Button>
    </div>
  )
}
