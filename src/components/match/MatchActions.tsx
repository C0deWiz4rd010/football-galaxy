import { CalendarPlus, Share2 } from 'lucide-react'
import { useHref } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { useShareLink } from '@/hooks/useShareLink'
import { hasCalendarEntry, matchCalendar } from '@/lib/calendar'
import { getCompetition } from '@/lib/competitions'
import type { Match } from '@/services/types'

/** Share the match and, once the kick-off is fixed, save it to a calendar. */
export function MatchActions({ match, city, now }: { match: Match; city?: string; now: number }) {
  const { t } = useLocale()
  const share = useShareLink()
  const url = new URL(useHref(`/${match.leagueId}/match/${match.id}`), window.location.origin).href
  const name = `${match.homeTeam.name} – ${match.awayTeam.name}`

  const save = () => {
    const file = new Blob([matchCalendar(match, { description: getCompetition(match.leagueId).name, url, city }, Date.now())], { type: 'text/calendar;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = `match-${match.id}.ics`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1_000)
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      <Button variant="outline" className="h-11" onClick={() => void share(name, url)}>
        <Share2 className="size-4" aria-hidden />
        {t('shareMatch')}
      </Button>
      {hasCalendarEntry(match, now) ? (
        <Button variant="outline" className="h-11" onClick={save}>
          <CalendarPlus className="size-4" aria-hidden />
          {t('saveToCalendar')}
        </Button>
      ) : null}
      {match.status === 'SCHEDULED' && match.timeTbd ? <p className="w-full text-center text-xs text-muted-foreground">{t('calendarLater')}</p> : null}
    </div>
  )
}
