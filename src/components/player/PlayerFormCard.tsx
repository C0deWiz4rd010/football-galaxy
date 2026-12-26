import { useState } from 'react'

import { Info } from 'lucide-react'
import { Link } from 'react-router-dom'

import { resultTone } from '@/components/league/tableStyles'
import { FormBadge } from '@/components/shared/FormBadge'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'
import type { usePlayerLog } from '@/hooks/queries/clubs'
import type { MessageKey } from '@/i18n/de'
import { matchPath } from '@/lib/matchPath'
import { FORM_POINTS, playerForm } from '@/lib/playerForm'
import { playerTraits, traitKey } from '@/lib/player-ratings'
import { cn, formatDate } from '@/lib/utils'
import type { Player } from '@/services/types'

const FORMULA: Array<[MessageKey, keyof typeof FORM_POINTS]> = [
  ['formulaBase', 'base'],
  ['formulaWin', 'win'],
  ['formulaDraw', 'draw'],
  ['formulaGoal', 'goal'],
  ['formulaAssist', 'assist'],
  ['formulaShot', 'shotOnTarget'],
  ['formulaSave', 'save'],
  ['formulaCleanSheet', 'cleanSheet'],
  ['formulaYellow', 'yellowCard'],
  ['formulaRed', 'redCard'],
]

/** Form from the last five appearances, with every match's share and the formula behind it. */
export function PlayerFormCard({ player, log }: { player: Player; log: ReturnType<typeof usePlayerLog> }) {
  const { t } = useLocale()
  const [explained, setExplained] = useState(false)
  const form = log.data && playerForm(log.data.matches, player.position)
  const traits = playerTraits(player)
  return (
    <section className="stat-card" aria-labelledby="player-form-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="player-form-heading" className="text-lg font-semibold tracking-tight">{t('recentForm')}</h2>
        <Button variant="ghost" className="-my-1 size-11 p-0" aria-label={t('formulaHeading')} aria-expanded={explained} aria-controls="form-formula" onClick={() => setExplained(!explained)}>
          <Info className="size-5" aria-hidden />
        </Button>
      </div>

      <div id="form-formula" hidden={!explained} className="surface-soft mb-3 rounded-lg p-3 text-sm">
        <p className="font-semibold">{t('formulaHeading')}</p>
        <p className="mt-1 text-muted-foreground">{t('formulaIntro')}</p>
        <dl className="mt-2">
          {FORMULA.map(([label, key]) => (
            <div key={key} className="flex justify-between gap-3 py-0.5">
              <dt>{t(label)}</dt>
              <dd className="font-mono tabular-nums">{FORM_POINTS[key] > 0 && key !== 'base' ? `+${FORM_POINTS[key]}` : String(FORM_POINTS[key]).replace('-', '−')}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">{t('formulaLimits')}</p>
      </div>

      {log.isPending ? (
        <Skeleton className="h-64" />
      ) : log.isError && !log.data ? (
        <div role="status" className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-warning-fg">{t('playerLogFailed')}</p>
          <Button variant="outline" className="h-11" onClick={() => void log.refetch()}>{t('retry')}</Button>
        </div>
      ) : form ? (
        <>
          <p className="flex items-baseline gap-3">
            <span className="font-mono text-4xl font-bold tabular-nums">{form.score}</span>
            <FormBadge form={form} variant="label" />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{form.matches.length === 1 ? t('formBasisOne') : t('formBasis', { count: form.matches.length })}</p>
          <ul className="mt-3 divide-y divide-border/40">
            {form.matches.map(({ match, points }) => {
              const result = match.goalsFor > match.goalsAgainst ? 'W' : match.goalsFor === match.goalsAgainst ? 'D' : 'L'
              return (
                <li key={match.matchId}>
                  <Link
                    to={matchPath({ id: match.matchId, leagueId: player.leagueId }) ?? '#'}
                    className="flex min-h-11 items-center gap-2 rounded-sm text-sm hover:bg-foreground/4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className={cn('grid size-[1.125rem] shrink-0 place-items-center rounded-xs text-2xs font-bold leading-none', resultTone[result])}>{t(`result${result}`)}</span>
                    <TeamCrest team={match.opponent} size={20} />
                    <span className="min-w-0 flex-1 truncate" title={formatDate(match.utcDate)}>{match.opponent.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {[match.goals && t('goalsShort', { count: match.goals }), match.assists && t('assistsShort', { count: match.assists })].filter(Boolean).join(' · ')}
                    </span>
                    <span className="w-8 text-right font-mono font-bold tabular-nums">{points}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t(player.stats.appearances ? 'playerLogMissing' : 'noAppearancesYet')}</p>
      )}

      {traits.length ? (
        <div className="mt-4 border-t border-border/50 pt-3">
          <p className="text-xs text-muted-foreground">{t('seasonTraits')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {traits.map((trait) => (
              <Badge key={trait} variant="outline">{t(traitKey[trait])}</Badge>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
