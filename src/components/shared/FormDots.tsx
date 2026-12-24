import { memo } from 'react'

import { Link } from 'react-router-dom'

import { resultTone } from '@/components/league/tableStyles'
import { useLocale } from '@/contexts/LocaleContext'
import { cn, formatDate } from '@/lib/utils'
import { matchPath } from '@/lib/matchPath'
import type { FormResult, LeagueId } from '@/services/types'

const word = { W: 'resultWin', D: 'resultDraw', L: 'resultLoss' } as const
const letter = { W: 'resultW', D: 'resultD', L: 'resultL' } as const

/**
 * Last five results as lettered chips (S/U/N or W/D/L), so the result never
 * depends on colour alone. One accessible summary instead of a tab stop per
 * dot; the per-match detail is a native tooltip. With `leagueId` a click opens
 * the match: a shortcut for the mouse, so the place must also offer the
 * matches as regular links (an open table row, the club's page).
 */
export const FormDots = memo(function FormDots({ form, className, leagueId }: { form: FormResult[]; className?: string; leagueId?: LeagueId }) {
  const { t } = useLocale()
  const recent = form.slice(-5)
  if (!recent.length) return null

  const describe = (result: FormResult) =>
    [t(word[result.result]), result.opponent ? `${t('versus')} ${result.opponent}` : '', result.score].filter(Boolean).join(' ')

  return (
    <span
      role="img"
      aria-label={t('formSummary', { results: recent.map(describe).join(', ') })}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {recent.map((result, index) => {
        const path = leagueId && result.matchId ? matchPath({ id: result.matchId, leagueId }) : undefined
        const chip = {
          'aria-hidden': true,
          title: result.opponent ? `${describe(result)} · ${formatDate(result.date)}` : undefined,
          className: cn('grid h-[1.125rem] w-[1.125rem] place-items-center rounded-xs text-2xs font-bold leading-none', resultTone[result.result]),
          children: t(letter[result.result]),
        }
        const key = `${result.date}-${index}`
        return path ? <Link key={key} {...chip} to={path} tabIndex={-1} className={cn(chip.className, 'relative z-sticky hover:ring-2 hover:ring-foreground/60')} /> : <span key={key} {...chip} />
      })}
    </span>
  )
})
