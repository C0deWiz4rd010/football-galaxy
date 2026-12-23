import { useState } from 'react'

import { Link } from 'react-router-dom'

import { AssetImage } from '@/components/shared/AssetImage'
import { EmptyState } from '@/components/shared/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { getCrestSources } from '@/lib/assetSources'
import { calledOffKey, EventPlayer, eventTypeKey, kickoffLabel } from '@/components/league/matchLabels'
import { createTeamCrest } from '@/lib/visualAssets'
import type { Match } from '@/services/types'

export function MatchOfTheDay({ match }: { match?: Match }) {
  const [open, setOpen] = useState(false)
  const { t } = useLocale()

  if (!match) {
    return (
      <section className="stat-card">
        <EmptyState
          title={t('noFeaturedMatch')}
          description={t('noMatchContextAvailable')}
          className="min-h-0 border-0 p-0"
        />
      </section>
    )
  }

  const isTodayLive = match.status === 'LIVE'

  return (
    <section className="stat-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">
            {t('matchCenter')}
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">{t('matchOfTheDay')}</h2>
        </div>
        {isTodayLive ? (
          <Badge className="border-danger/30 bg-danger/15 text-red-500">LIVE</Badge>
        ) : (
          <Badge variant="outline">
            {match.status === 'FINISHED' ? t('fullTime') : match.status === 'POSTPONED' ? t(calledOffKey(match.calledOff)) : t('upcoming')}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        <Link to={`/${match.leagueId}/team/${match.homeTeam.id}`} className="group">
          <AssetImage
            src={match.homeTeam.crest}
            fallbackSrc={[
              ...getCrestSources(match.homeTeam),
              createTeamCrest(
                match.homeTeam.shortName,
                match.homeTeam.primaryColor,
                match.homeTeam.secondaryColor,
                0,
              ),
            ]}
            alt=""
            className="mx-auto h-16 w-16 rounded-lg object-cover transition group-hover:scale-[1.02]"
            loading="lazy"
          />
          <p className="mt-2 text-sm font-medium">{match.homeTeam.shortName}</p>
        </Link>
        <div className="rounded-lg border border-border/60 bg-foreground/5 px-4 py-3 font-mono text-4xl font-bold">
          {match.homeScore ?? '-'}-{match.awayScore ?? '-'}
        </div>
        <Link to={`/${match.leagueId}/team/${match.awayTeam.id}`} className="group">
          <AssetImage
            src={match.awayTeam.crest}
            fallbackSrc={[
              ...getCrestSources(match.awayTeam),
              createTeamCrest(
                match.awayTeam.shortName,
                match.awayTeam.primaryColor,
                match.awayTeam.secondaryColor,
                1,
              ),
            ]}
            alt=""
            className="mx-auto h-16 w-16 rounded-lg object-cover transition group-hover:scale-[1.02]"
            loading="lazy"
          />
          <p className="mt-2 text-sm font-medium">{match.awayTeam.shortName}</p>
        </Link>
      </div>

      <div className="mt-4 rounded-lg border border-border/60 bg-foreground/4 px-4 py-3 text-center">
        <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">
          {t('kickoffAndVenue')}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {kickoffLabel(match, t)} — {match.venue ?? t('venuePending')}
        </p>
      </div>

      <Button variant="outline" className="mt-4 w-full" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? t('hideEvents') : t('viewEvents')}
      </Button>
      {open ? (
          <ol className="fg-reveal mt-4 space-y-2">
            {match.events.length > 0 ? (
              match.events.map((event) => (
                <li key={event.id} className="surface-soft rounded-md px-3 py-2 text-sm">
                  <span className="font-mono">{event.minute}</span> {t(eventTypeKey[event.type])} ·{' '}
                  {event.playerId ? (
                    <Link
                      to={`/${match.leagueId}/player/${event.playerId}`}
                      className="font-medium hover:text-primary"
                    >
                      <EventPlayer event={event} />
                    </Link>
                  ) : (
                    <EventPlayer event={event} />
                  )}
                  <span className="text-muted-foreground"> ({(event.side === 'home' ? match.homeTeam : match.awayTeam).shortName})</span>
                </li>
              ))
            ) : (
              <li className="surface-soft rounded-md px-3 py-2 text-sm text-muted-foreground">
                {t('noEventTimeline')}
              </li>
            )}
          </ol>
        ) : null}
    </section>
  )
}
