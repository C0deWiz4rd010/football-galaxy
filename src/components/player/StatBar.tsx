import { MetricTile } from '@/components/shared/MetricTile'
import { useLocale } from '@/contexts/LocaleContext'
import { formatNumber } from '@/lib/utils'
import type { Player, PlayerMatch, Standing } from '@/services/types'

/**
 * The season in six numbers. Goalkeepers get saves and clean sheets instead of
 * goals and assists. Those come from the match list, so they wait for it, and
 * results are the team's: the feeds do not say who was in goal for a goal.
 */
export function StatBar({ player, standing, log }: { player: Player; standing?: Standing; log?: PlayerMatch[] }) {
  const { t } = useLocale()
  const { appearances, starts, subAppearances, goals, assists, yellowCards, redCards } = player.stats
  const perMatch = (value: number) => (appearances ? t('perMatch', { value: formatNumber(value / appearances, 2) }) : undefined)
  const sum = (value: (match: PlayerMatch) => number) => log?.reduce((total, match) => total + value(match), 0)
  // The feed can miss a match, so say how many are counted.
  const counted = log && t('fromMatches', { count: log.length })

  const main =
    player.position === 'GK'
      ? ([
          ['saves', sum((match) => match.saves ?? 0)],
          ['cleanSheets', sum((match) => (match.goalsAgainst === 0 ? 1 : 0))],
          ['teamWins', sum((match) => (match.goalsFor > match.goalsAgainst ? 1 : 0))],
        ] as const)
      : ([
          ['goals', goals],
          ['assists', assists],
          ['goalContributions', goals + assists],
        ] as const)

  return (
    <section className="stat-card" aria-labelledby="player-season-heading">
      <h2 id="player-season-heading" className="text-lg font-semibold tracking-tight">{t('playerSeason')}</h2>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MetricTile label={t('appearancesLabel')} value={appearances} helper={appearances ? t('startsAndSubs', { starts, subs: subAppearances }) : t('noAppearancesYet')} />
        {main.map(([label, value]) => (
          <MetricTile key={label} label={t(label)} value={value ?? '–'} helper={player.position === 'GK' ? counted : perMatch(value ?? 0)} />
        ))}
        <MetricTile label={t('cards')} value={yellowCards + redCards} helper={t('cardsSplit', { yellow: yellowCards, red: redCards })} />
        <MetricTile label={t('clubPlace')} value={standing ? `#${standing.position}` : '–'} helper={standing ? t('pointsLabel', { count: standing.points }) : undefined} />
      </div>
    </section>
  )
}
