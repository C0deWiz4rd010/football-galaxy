import { Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'

import { ChartTooltip } from './ChartTooltip'
import { axisTick, chartColors, legendProps, tooltipProps, useChartMotion } from './chartTheme'

export interface RadarSeries {
  key: string
  name: string
  /** `reference` is the dashed comparison shape (league median, second player). */
  tone?: 'primary' | 'secondary' | 'reference'
  /** For comparisons of up to four: outline in the colour of the entry instead of a tone. */
  color?: string
}

const toneStyle = {
  primary: { stroke: chartColors.primary, fill: chartColors.primary, fillOpacity: 0.32 },
  secondary: { stroke: chartColors.secondary, fill: chartColors.secondary, fillOpacity: 0.18, strokeDasharray: '5 4' },
  reference: { stroke: chartColors.muted, fill: chartColors.muted, fillOpacity: 0.06, strokeDasharray: '4 4' },
} as const

/** Longer names take two lines, or narrow cards would cut them off. */
function AxisName({ x = 0, y = 0, cx = 0, cy = 0, textAnchor, payload }: { x?: number; y?: number; cx?: number; cy?: number; textAnchor?: 'start' | 'middle' | 'end'; payload?: { value: string } }) {
  const [first = '', ...rest] = (payload?.value ?? '').replace('/', '/ ').split(' ')
  // Recharts gives the outer grid point: keep a gap to it on every side.
  // About 7 px a letter: a long word moves inwards instead of over the edge.
  const width = Math.max(first.length, rest.join(' ').length) * 7
  const left = textAnchor === 'start' ? Math.min(x + 4, 2 * cx - width) : textAnchor === 'end' ? Math.max(x - 4, width) : x
  const top = y + (textAnchor === 'middle' ? (y > cy ? 12 : -2) : 4)
  return (
    <text x={left} y={top} textAnchor={textAnchor} fontSize={axisTick.fontSize} fill={axisTick.fill}>
      <tspan x={left}>{first}</tspan>
      {rest.length ? <tspan x={left} dy="1.1em">{rest.join(' ')}</tspan> : null}
    </text>
  )
}

/**
 * The one radar used across team, player and compare pages. Values are
 * expected on a 0–100 scale (percentile or league-normalised rank).
 */
export function ProfileRadar({
  data,
  series,
  height = 300,
  valueSuffix = '',
}: {
  data: Array<{ name: string } & Record<string, number | string>>
  series: RadarSeries[]
  height?: number
  valueSuffix?: string
}) {
  const chartMotion = useChartMotion()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="68%">
        <PolarGrid stroke={chartColors.grid} />
        <PolarAngleAxis dataKey="name" tick={AxisName} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Tooltip {...tooltipProps} content={<ChartTooltip />} formatter={(value) => `${String(value)}${valueSuffix}`} />
        {series.length > 1 ? <Legend {...legendProps} wrapperStyle={{ ...legendProps.wrapperStyle, paddingTop: 14 }} /> : null}
        {series.map((item) => (
          <Radar {...chartMotion} key={item.key} name={item.name} dataKey={item.key} strokeWidth={2} {...(item.color ? { stroke: item.color, fill: item.color, fillOpacity: 0.06 } : toneStyle[item.tone ?? 'primary'])} />
        ))}
      </RadarChart>
    </ResponsiveContainer>
  )
}
