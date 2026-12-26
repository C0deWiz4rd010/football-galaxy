import { useLayoutEffect, useRef, useState } from 'react'

import { Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'

import { kickoffLabel, liveClock, stageLabel } from '@/components/league/matchLabels'
import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { useLocale } from '@/contexts/LocaleContext'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { CupTie, KnockoutRound } from '@/lib/cups'
import { matchPath } from '@/lib/matchPath'
import { cn, formatDate } from '@/lib/utils'
import type { Match } from '@/services/types'

const isScored = (match: Match) => match.homeScore !== undefined && match.awayScore !== undefined

function ClubLine({ tie, side }: { tie: CupTie; side: 'home' | 'away' }) {
  const { t } = useLocale()
  const club = tie[side]
  const won = tie.winner === side
  return (
    <p className={cn('flex min-h-9 items-center gap-2 px-2.5 text-sm', tie.winner && !won && 'text-muted-foreground')}>
      <TeamCrest team={club} size={20} />
      <span className={cn('min-w-0 flex-1 truncate', won && 'font-semibold')}>{club.name}</span>
      {won ? <span className="sr-only">{t('tieWinner')}</span> : null}
      {tie.shootout ? <span className="text-2xs tabular-nums text-muted-foreground">({tie.shootout[side]})</span> : null}
      {tie.aggregate ? <span className={cn('font-mono tabular-nums', won && 'font-bold')}>{tie.aggregate[side]}</span> : null}
    </p>
  )
}

/** Two clubs with their total; each leg leads to its match. */
function TieCard({ tie }: { tie: CupTie }) {
  const { t } = useLocale()
  return (
    <article aria-label={`${tie.home.name} – ${tie.away.name}`} className="overflow-hidden rounded-md border border-border/60 bg-card">
      <ClubLine tie={tie} side="home" />
      <span aria-hidden className="block h-px bg-border/60" />
      <ClubLine tie={tie} side="away" />
      <ul className="divide-y divide-border/40 border-t border-border/60 bg-foreground/4 text-xs">
        {tie.legs.map((match) => {
          const leg = match.cup?.leg
          const result = isScored(match) ? `${match.homeTeam.shortName} ${match.homeScore}:${match.awayScore} ${match.awayTeam.shortName}` : kickoffLabel(match, t)
          const content = (
            <>
              <span className="text-muted-foreground">{leg ? t(leg === 1 ? 'firstLeg' : 'secondLeg') : isScored(match) ? formatDate(match.utcDate) : null}</span>
              <span className={cn('text-right tabular-nums', match.status === 'LIVE' && 'font-semibold text-live')}>
                {result}
                {match.status === 'LIVE' ? ` · ${liveClock(match, t)}` : null}
              </span>
            </>
          )
          const className = 'flex min-h-11 items-center justify-between gap-2 px-2.5'
          const path = matchPath(match)
          return (
            <li key={match.id}>
              {path ? (
                <Link to={path} className={cn(className, 'hover:bg-foreground/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring')}>
                  {content}
                </Link>
              ) : (
                <div className={className}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </article>
  )
}

/** The rounds after the league phase: side by side where they fit, else one at a time. */
export function KnockoutBoard({ rounds }: { rounds: KnockoutRound[] }) {
  const { t } = useLocale()
  const sideBySide = useMediaQuery('(min-width: 1440px)')
  const [picked, setPicked] = useState<string>()
  const listRef = useRef<HTMLDivElement>(null)
  // The latest round is the one people come for.
  const active = rounds.find((round) => round.stage === picked) ?? rounds.at(-1)

  useLayoutEffect(() => {
    const list = listRef.current
    const button = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    // Not scrollIntoView: that would also move the page.
    if (list && button) list.scrollLeft = button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2
  }, [active?.stage, sideBySide])

  if (!active) return <EmptyState icon={Trophy} headingAs="h2" title={t('knockoutPending')} description={t('knockoutPendingHint')} />

  if (sideBySide && rounds.length > 1) {
    return (
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(0, 1fr))` }}>
        {rounds.map((round) => (
          <section key={round.stage} aria-labelledby={`round-${round.stage}`} className="flex flex-col">
            <h2 id={`round-${round.stage}`} className="mb-2 text-sm font-semibold">
              {stageLabel(round.stage, t)}
            </h2>
            {/* Later rounds have fewer ties: spread them to line up with their feeders. */}
            <div className="flex flex-1 flex-col justify-around gap-3">
              {round.ties.map((tie) => (
                <TieCard key={tie.id} tie={tie} />
              ))}
            </div>
          </section>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div role="group" ref={listRef} aria-label={t('knockoutRounds')} className="relative flex gap-1.5 overflow-x-auto pb-1">
        {rounds.map((round) => (
          <button
            key={round.stage}
            type="button"
            aria-pressed={round === active}
            onClick={() => setPicked(round.stage)}
            className={cn(
              'min-h-11 shrink-0 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              round === active ? 'border-primary/60 bg-primary/10 text-foreground' : 'border-border/60 text-muted-foreground hover:text-foreground',
            )}
          >
            {stageLabel(round.stage, t)}
          </button>
        ))}
      </div>
      <section aria-label={stageLabel(active.stage, t)} className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {active.ties.map((tie) => (
          <TieCard key={tie.id} tie={tie} />
        ))}
      </section>
    </div>
  )
}
