import { useEffect, useMemo, useState } from 'react'

import { Pause, Play, X } from 'lucide-react'

import { clubLines } from '@/components/charts/chartTheme'
import { CompactTable } from '@/components/league/CompactTable'
import PositionChart from '@/components/league/PositionChart'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { useUrlParam } from '@/hooks/useUrlState'
import { type JourneyStep, seasonJourney } from '@/lib/seasonJourney'
import type { Match, Standing } from '@/services/types'

const STEP_MS = 900
const SLOTS = clubLines.length

/** The table after every round, with the way of up to five clubs. */
export default function SeasonJourney({ standings, matches }: { standings: Standing[]; matches?: Match[] }) {
  const { t } = useLocale()
  const steps = useMemo(() => seasonJourney(standings, matches), [standings, matches])
  if (!steps) {
    return (
      <section className="stat-card">
        <EmptyState title={t('journeyEmpty')} description={t('journeyEmptyHint')} className="min-h-0 border-0 p-0" />
      </section>
    )
  }
  return <Journey steps={steps} standings={standings} />
}

function Journey({ steps, standings }: { steps: JourneyStep[]; standings: Standing[] }) {
  const { t, locale } = useLocale()
  const { teams: followed } = useFavorites()
  const last = steps.length - 1
  // Undefined follows the latest round, also when a new one begins.
  const [picked, setPicked] = useState<number>()
  const [playing, setPlaying] = useState(false)
  const index = Math.min(picked ?? last, last)
  const step = steps[index]!

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      setPicked(index + 1)
      if (index + 1 >= last) setPlaying(false)
    }, STEP_MS)
    return () => window.clearTimeout(timer)
  }, [index, last, playing])

  const pick = (next: number) => {
    setPlaying(false)
    setPicked(next)
  }
  const play = () => {
    if (index >= last) setPicked(0)
    setPlaying(!playing)
  }

  const labels = useMemo(() => {
    const dates = new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' })
    return steps.map((item) => {
      const range = dates.formatRange(new Date(item.start), new Date(item.end))
      return item.matchday ? `${t('matchday')} ${item.matchday} · ${range}` : range
    })
  }, [locale, steps, t])

  // A club keeps its place in the list, so removing another never changes its colour.
  const [param, setParam] = useUrlParam('clubs')
  const byId = useMemo(() => new Map(standings.map((row) => [row.team.id, row.team])), [standings])
  const slots = useMemo(() => {
    const wanted = param ?? [...new Set([...followed.map((team) => team.id).filter((id) => byId.has(id)), ...standings.slice(0, 3).map((row) => row.team.id)])].slice(0, SLOTS).join()
    const seen = new Set<string>()
    const ids = wanted.split(',').slice(0, SLOTS).map((id) => (byId.has(id) && !seen.has(id) && seen.add(id) ? id : ''))
    return Array.from({ length: SLOTS }, (_, slot) => ids[slot] ?? '')
  }, [byId, followed, param, standings])
  const setSlot = (slot: number, id: string) => setParam(slots.map((current, at) => (at === slot ? id : current)).join())
  const free = slots.indexOf('')
  const clubs = slots.map((id) => byId.get(id))

  return (
    <div className="space-y-4">
      <section className="stat-card" aria-labelledby="journey-heading">
        <h2 id="journey-heading" className="text-lg font-semibold tracking-tight">{t('journeyHeading')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('journeyHint')}</p>
        <div className="mt-3 flex items-center gap-3">
          <Button variant="outline" className="size-11 shrink-0 rounded-full p-0" onClick={play} disabled={last === 0} aria-label={t(playing ? 'journeyPause' : 'journeyPlay')}>
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </Button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tabular-nums">{labels[index]}</p>
            <input
              type="range"
              min={0}
              max={last}
              value={index}
              disabled={last === 0}
              onChange={(event) => pick(Number(event.target.value))}
              aria-label={t('journeySlider')}
              aria-valuetext={labels[index]}
              className="h-11 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
        {/* Keeps its line, so the page does not jump while playing. */}
        <p className="min-h-5 text-xs text-muted-foreground">
          {step.catchUps.length
            ? t('journeyCatchUps', { matches: step.catchUps.map((match) => `${match.homeTeam.shortName}–${match.awayTeam.shortName} (${t('matchday')} ${match.matchday})`).join(', ') })
            : null}
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <section className="stat-card" aria-labelledby="positions-heading">
          <h2 id="positions-heading" className="text-base font-semibold tracking-tight">{t('positionHistory')}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t('positionHistoryHint')}</p>
          <div className="my-3 flex flex-wrap items-center gap-2">
            {clubs.map((club, slot) =>
              club ? (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => setSlot(slot, '')}
                  aria-label={t('removeClub', { club: club.name })}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border/60 px-3 text-sm hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: clubLines[slot] }} />
                  {club.shortName}
                  <X className="size-3.5 text-muted-foreground" aria-hidden />
                </button>
              ) : null,
            )}
            {free >= 0 ? (
              <select
                value=""
                onChange={(event) => setSlot(free, event.target.value)}
                aria-label={t('addClub')}
                className="h-11 max-w-full rounded-full border border-border/60 bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{t('addClub')}</option>
                {standings.filter((row) => !slots.includes(row.team.id)).map((row) => (
                  <option key={row.team.id} value={row.team.id}>{row.team.name}</option>
                ))}
              </select>
            ) : null}
          </div>
          <PositionChart steps={steps} clubs={clubs} labels={labels} current={index} onPick={pick} />
        </section>
        <section className="stat-card">
          <CompactTable caption={labels[index]!} rows={step.table} before={steps[index - 1]?.table} standings={standings} marked={new Set(slots)} />
        </section>
      </div>
    </div>
  )
}
