import { CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { axisTick, chartColors, clubLines, tooltipProps, useChartMotion } from '@/components/charts/chartTheme'
import { useLocale } from '@/contexts/LocaleContext'
import type { JourneyStep } from '@/lib/seasonJourney'
import type { Team } from '@/services/types'

interface PositionChartProps {
  steps: JourneyStep[]
  /** One place per line colour; empty places stay empty so colours never move. */
  clubs: Array<Team | undefined>
  labels: string[]
  /** The round marked with a line. */
  current?: number
  onPick?: (index: number) => void
  /** What screen readers hear instead of the chart. */
  description?: string
}

/** Table position by round, first place on top, each line named at its end. */
export default function PositionChart({ steps, clubs, labels, current, onPick, description }: PositionChartProps) {
  const { t } = useLocale()
  const motion = useChartMotion()
  const total = steps[0]!.table.length
  const data = steps.map((step, index) => ({ index, ...Object.fromEntries(step.table.map((row) => [`c${row.teamId}`, row.position])) }))
  return (
    <div role="img" aria-label={description ?? t('positionChartLabel')} className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 40, bottom: 0, left: -28 }} onClick={(state) => typeof state?.activeTooltipIndex === 'number' && onPick?.(state.activeTooltipIndex)} className={onPick && 'cursor-pointer'}>
          <CartesianGrid vertical={false} stroke={chartColors.grid} />
          <XAxis dataKey="index" tick={axisTick} tickLine={false} tickFormatter={(index: number) => String(steps[index]?.matchday ?? index + 1)} minTickGap={12} />
          <YAxis reversed interval={0} domain={[1, total]} ticks={[1, Math.round(total / 4), Math.round(total / 2), Math.round((total * 3) / 4), total]} tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
          {current === undefined ? null : <ReferenceLine x={current} stroke={chartColors.muted} />}
          <Tooltip {...tooltipProps} content={<ChartTooltip />} cursor={{ stroke: chartColors.muted, strokeDasharray: '3 3' }} labelFormatter={(index) => labels[Number(index)] ?? ''} formatter={(value) => t('positionOf', { position: Number(value) })} itemSorter={(item) => Number(item.value)} />
          {clubs.map((club, slot) =>
            club ? (
              <Line key={club.id} {...motion} type="linear" dataKey={`c${club.id}`} name={club.name} stroke={clubLines[slot]} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: chartColors.surface, strokeWidth: 2 }}>
                <LabelList
                  content={({ x, y, index }) =>
                    index === steps.length - 1 ? (
                      <text x={Number(x) + 6} y={Number(y)} dy="0.35em" className="fill-foreground text-2xs font-semibold">
                        {club.shortName}
                      </text>
                    ) : null
                  }
                />
              </Line>
            ) : null,
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
