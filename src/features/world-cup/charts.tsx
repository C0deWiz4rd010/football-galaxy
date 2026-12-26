import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { chartColors, clubLines, legendProps, tooltipProps, useChartMotion } from '@/components/charts/chartTheme'
import { useLocale } from '@/contexts/LocaleContext'
import { POSITION_ORDER, positionBucket, positionGroupKey } from '@/lib/positions'
import type { WorldCupSquadPlayer } from '@/services/worldCup/types'

function Donut({ data, label, height }: { data: Array<{ name: string; value: number; color: string }>; label: string; height: number }) {
  const chartMotion = useChartMotion()
  return (
    <div role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Tooltip {...tooltipProps} content={<ChartTooltip />} />
          <Legend {...legendProps} />
          <Pie {...chartMotion} data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%" paddingAngle={2} stroke={chartColors.surface} strokeWidth={2}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Squad composition donut grouped into goalkeeper/defender/midfielder/forward. */
export function SquadPositionChart({ players }: { players: WorldCupSquadPlayer[] }) {
  const { t } = useLocale()
  const counts = new Map<string, number>()
  for (const player of players) {
    const bucket = positionBucket(player.position)
    const name = bucket ? t(positionGroupKey[bucket]) : t('posUnknown')
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const order = [...POSITION_ORDER.map((code) => t(positionGroupKey[code])), t('posUnknown')]
  const data = order
    .filter((name) => counts.has(name))
    .map((name, index) => ({ name, value: counts.get(name)!, color: clubLines[index] ?? chartColors.muted }))

  if (!data.length) return null
  return <Donut data={data} label={t('wcSquadCompositionAria')} height={200} />
}

/** Overview pulse: live / upcoming / finished match distribution as a donut. */
export function MatchStatePulse({ live, upcoming, recent }: { live: number; upcoming: number; recent: number }) {
  const { t } = useLocale()
  const data = [
    { name: t('wcStateLive'), value: live, color: chartColors.live },
    { name: t('wcStateUpcoming'), value: upcoming, color: chartColors.secondary },
    { name: t('wcStateFinished'), value: recent, color: chartColors.muted },
  ].filter((entry) => entry.value > 0)

  // A single state (e.g. an archived, finished tournament) is a full ring: no information.
  if (data.length < 2) return null
  return <Donut data={data} label={t('wcMatchStateAria')} height={200} />
}
