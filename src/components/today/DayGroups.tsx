import { useId, type ReactNode } from 'react'

import { ChevronDown } from 'lucide-react'

import { useLocale } from '@/contexts/LocaleContext'
import { getCompetition } from '@/lib/competitions'
import type { DayGroups as Groups } from '@/lib/today'
import { cn } from '@/lib/utils'
import type { CompetitionId, Match } from '@/services/types'

import { MatchList } from './MatchList'
import { useCollapsedLeagues } from './useCollapsedLeagues'

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="stat-card p-0" aria-labelledby={id}>
      <h2 id={id} className="border-b border-border/50 px-3 py-2.5 text-sm font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

interface LeagueSectionProps {
  leagueId: CompetitionId
  matches: Match[]
  open: boolean
  onToggle: () => void
  newGoals: ReadonlySet<string>
}

function LeagueSection({ leagueId, matches, open, onToggle, newGoals }: LeagueSectionProps) {
  const { t } = useLocale()
  const id = useId()
  const league = getCompetition(leagueId)
  return (
    <section className="stat-card p-0" aria-label={league.name}>
      <h2 className="text-sm font-semibold">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-h-11 w-full items-center gap-2 px-3 text-left hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <img src={league.logo} alt="" width={22} height={22} className="size-[22px] shrink-0 rounded-xs bg-white/90 object-contain p-0.5" />
          <span className="min-w-0 flex-1 truncate">{league.name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t(matches.length === 1 ? 'matchCountOne' : 'matchCount', { count: matches.length })}
          </span>
          <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div id={id} hidden={!open} className="border-t border-border/50">
        <MatchList matches={matches} newGoals={newGoals} />
      </div>
    </section>
  )
}

/** The matches of a day: followed first, then running, then by competition (foldable). */
export function DayGroups({ groups, newGoals }: { groups: Groups; newGoals: ReadonlySet<string> }) {
  const { t } = useLocale()
  const [collapsed, toggle] = useCollapsedLeagues()
  return (
    <>
      {groups.favorites.length ? (
        <Section title={t('favorites')}>
          <MatchList matches={groups.favorites} showLeague newGoals={newGoals} />
        </Section>
      ) : null}
      {groups.running.length ? (
        <Section title={t('runningMatches')}>
          <MatchList matches={groups.running} showLeague newGoals={newGoals} />
        </Section>
      ) : null}
      {groups.leagues.map(({ leagueId, matches }) => (
        <LeagueSection
          key={leagueId}
          leagueId={leagueId}
          matches={matches}
          open={!collapsed.includes(leagueId)}
          onToggle={() => toggle(leagueId)}
          newGoals={newGoals}
        />
      ))}
    </>
  )
}
