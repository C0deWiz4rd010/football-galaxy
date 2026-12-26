import { useMemo, useRef, useState } from 'react'

import { ArrowDown, ChevronLeft, ChevronRight, RotateCcw, Share2, X } from 'lucide-react'

import { ClubOutlook } from '@/components/league/ClubOutlook'
import { CompactTable } from '@/components/league/CompactTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { TeamCrest } from '@/components/shared/TeamCrest'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useDataSource } from '@/contexts/DataSourceContext'
import { useLocale } from '@/contexts/LocaleContext'
import { useShareLink } from '@/hooks/useShareLink'
import { useUrlParam } from '@/hooks/useUrlState'
import { getLeague } from '@/lib/leagues'
import { groupMatchweeks } from '@/lib/matchweeks'
import { decodeTips, encodeTips, MAX_GOALS, openMatches, simulatedTable, type Tips, validTips } from '@/lib/simulation'
import { cn } from '@/lib/utils'
import type { Match, Standing } from '@/services/types'

const storageKey = (leagueId: string, season: string) => `football-simulation-v1:${leagueId}:${season}`

function readTips(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}')
  } catch {
    return {}
  }
}

function writeTips(key: string, tips: Tips) {
  try {
    if (Object.keys(tips).length) localStorage.setItem(key, JSON.stringify(tips))
    else localStorage.removeItem(key)
  } catch {
    // Private mode or full storage: the entries last as long as the page.
  }
}

function TipRow({ match, tip, disabled, onChange }: { match: Match; tip?: [number, number]; disabled: boolean; onChange: (tip: [number, number] | undefined) => void }) {
  const { t } = useLocale()
  const { homeTeam: home, awayTeam: away } = match
  const outcome = tip && Math.sign(tip[0] - tip[1])
  // A field emptied on the way to another number: the tip itself stays until then.
  const [emptied, setEmptied] = useState<0 | 1>()
  const quick = [
    { sign: 1, text: '1', label: t('tipWin', { club: home.name }), tip: [1, 0] },
    { sign: 0, text: 'X', label: t('tipDraw'), tip: [1, 1] },
    { sign: -1, text: '2', label: t('tipWin', { club: away.name }), tip: [0, 1] },
  ] as const
  const goals = (side: 0 | 1) => (
    <input
      type="text"
      inputMode="numeric"
      maxLength={2}
      disabled={disabled}
      value={emptied === side ? '' : (tip?.[side] ?? '')}
      placeholder="–"
      aria-label={t('tipGoals', { club: side ? away.name : home.name })}
      onFocus={(event) => event.target.select()}
      onBlur={() => setEmptied(undefined)}
      onChange={(event) => {
        const text = event.target.value.trim()
        if (!text) return setEmptied(side)
        if (!/^\d+$/.test(text)) return
        setEmptied(undefined)
        const next: [number, number] = [tip?.[0] ?? 0, tip?.[1] ?? 0]
        next[side] = Math.min(MAX_GOALS, Number(text))
        onChange(next)
      }}
      className="h-11 w-10 rounded-md border border-border/60 bg-background/50 text-center font-mono text-base font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  )
  return (
    <li role="group" aria-label={`${home.name} – ${away.name}`} className="py-2.5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
        <span className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate font-medium">{home.shortName}</span>
          <TeamCrest team={home} size={22} />
        </span>
        <span className="flex items-center gap-1">
          {goals(0)}
          <span aria-hidden>:</span>
          {goals(1)}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <TeamCrest team={away} size={22} />
          <span className="truncate font-medium">{away.shortName}</span>
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-center gap-1.5">
        {/* Balances the clear button, so the three stay centred. */}
        <span aria-hidden className="size-11" />
        {quick.map((option) => (
          <button
            key={option.text}
            type="button"
            disabled={disabled}
            aria-pressed={outcome === option.sign}
            aria-label={option.label}
            title={option.label}
            onClick={() => onChange([...option.tip])}
            className={cn(
              'h-11 w-14 rounded-md border text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              outcome === option.sign ? 'border-primary bg-primary/15' : 'border-border/60 text-muted-foreground hover:text-foreground',
            )}
          >
            {option.text}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || !tip}
          aria-label={t('tipClear', { match: `${home.name} – ${away.name}` })}
          onClick={() => onChange(undefined)}
          className={cn('grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !tip && 'invisible')}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </li>
  )
}

/** Predict the open matches and see the table that follows. Always marked as a simulation. */
export default function TableCalculator({ standings, matches }: { standings: Standing[]; matches?: Match[] }) {
  const { t } = useLocale()
  const actual = useMemo(() => (matches ? simulatedTable(standings, matches, {}) : null), [standings, matches])
  if (!matches || !actual) {
    return (
      <section className="stat-card">
        <EmptyState title={t('calculatorUnavailable')} description={t('calculatorUnavailableHint')} className="min-h-0 border-0 p-0" />
      </section>
    )
  }
  return <Calculator standings={standings} matches={matches} actual={actual} />
}

function Calculator({ standings, matches, actual }: { standings: Standing[]; matches: Match[]; actual: NonNullable<ReturnType<typeof simulatedTable>> }) {
  const { t, locale } = useLocale()
  const { season } = useDataSource()
  const leagueId = standings[0]!.leagueId
  const key = storageKey(leagueId, season)
  const share = useShareLink()
  const tableRef = useRef<HTMLElement>(null)
  const [link, setLink] = useUrlParam('sim')
  const [stored, setStored] = useState<unknown>(() => readTips(key))
  const open = useMemo(() => openMatches(matches), [matches])
  const own = useMemo(() => validTips(stored, open), [open, stored])
  const shared = useMemo(() => (link ? validTips(decodeTips(link), open) : null), [link, open])
  const tips = shared ?? own
  const count = Object.keys(tips).length

  const save = (next: Tips) => {
    setStored(next)
    writeTips(key, next)
  }
  const change = (id: string, tip: [number, number] | undefined) => {
    const next = { ...own }
    if (tip) next[id] = tip
    else delete next[id]
    save(next)
  }

  const rounds = useMemo(() => groupMatchweeks(open), [open])
  // By id: when a round is finished, the list gets shorter and an index would jump.
  const [roundId, setRoundId] = useState<string>()
  const index = Math.max(0, rounds.findIndex((round) => round.id === roundId))
  const round = rounds[index]
  const dates = useMemo(() => new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' }), [locale])
  const table = useMemo(() => simulatedTable(standings, matches, tips) ?? actual, [actual, matches, standings, tips])

  const shareTips = () => {
    const url = new URL(window.location.href)
    url.search = new URLSearchParams({ tab: 'table', mode: 'calculator', sim: encodeTips(tips) }).toString()
    void share(`${t('calculatorHeading')} · ${getLeague(leagueId).name}`, url.href)
  }
  const arrow = 'flex size-11 items-center justify-center rounded-full border border-border/60 hover:bg-foreground/5 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <div className="space-y-4">
        <section className="stat-card" aria-labelledby="calculator-heading">
          <h2 id="calculator-heading" className="text-lg font-semibold tracking-tight">{t('calculatorHeading')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('calculatorHint')}</p>
          {/* On narrow screens the table is far below the matches. */}
          <Button
            variant="outline"
            className="mt-3 h-11 xl:hidden"
            onClick={() => tableRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
          >
            <ArrowDown className="size-4" aria-hidden />
            {t('toSimulation')}
          </Button>
          {shared ? (
            <div role="status" className="mt-3 rounded-lg border border-info/40 bg-info/10 p-3 text-sm">
              <p>{t('sharedSimulation')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button className="h-11" onClick={() => { save(shared); setLink(undefined) }}>{t('adoptSimulation')}</Button>
                <Button variant="outline" className="h-11" onClick={() => setLink(undefined)}>{t('showOwnTips')}</Button>
              </div>
            </div>
          ) : null}
          {round ? (
            <>
              <div className="mt-3 flex items-center justify-between gap-2">
                <button type="button" className={arrow} disabled={index === 0} aria-label={t('previousRound')} onClick={() => setRoundId(rounds[index - 1]!.id)}>
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <p className="text-center text-sm" aria-live="polite">
                  <span className="block font-semibold">{round.matchday ? `${t('matchday')} ${round.matchday}` : dates.formatRange(new Date(round.start), new Date(round.end))}</span>
                  <span className="block text-xs text-muted-foreground">
                    {round.matchday ? dates.formatRange(new Date(round.start), new Date(round.end)) : t('roundOf', { index: index + 1, total: rounds.length })}
                  </span>
                </p>
                <button type="button" className={arrow} disabled={index >= rounds.length - 1} aria-label={t('nextRound')} onClick={() => setRoundId(rounds[index + 1]!.id)}>
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
              <ul className="mt-2 divide-y divide-border/40">
                {round.matches.map((match) => (
                  <TipRow key={match.id} match={match} tip={tips[match.id]} disabled={Boolean(shared)} onChange={(tip) => change(match.id, tip)} />
                ))}
              </ul>
            </>
          ) : (
            <EmptyState title={t('noOpenMatches')} description={t('noOpenMatchesHint')} className="min-h-0 border-0 p-0" />
          )}
        </section>
        <ClubOutlook standings={standings} matches={matches} />
      </div>

      <section ref={tableRef} className="stat-card scroll-mt-header-offset xl:sticky xl:top-header-offset" aria-labelledby="simulation-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="simulation-heading">
            <Badge variant="outline">{t('simulationBadge')}</Badge>
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11" disabled={!count} onClick={shareTips}>
              <Share2 className="size-4" aria-hidden />
              {t('shareSimulation')}
            </Button>
            <Button variant="outline" className="h-11" disabled={!count || Boolean(shared)} onClick={() => save({})}>
              <RotateCcw className="size-4" aria-hidden />
              {t('resetTips')}
            </Button>
          </div>
        </div>
        <p className="my-2 text-xs text-muted-foreground" aria-live="polite">
          {count === 0 ? t('simulationNoteNone') : count === 1 ? t('simulationNoteOne') : t('simulationNote', { count })}
        </p>
        <CompactTable caption={t('simulationBadge')} rows={table} before={actual} standings={standings} zones />
      </section>
    </div>
  )
}
