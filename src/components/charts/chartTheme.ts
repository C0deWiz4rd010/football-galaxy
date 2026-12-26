/**
 * Shared Recharts styling. Every colour is a CSS custom property, so charts
 * follow the active palette and light/dark mode without re-rendering.
 */
import { createElement } from 'react'

import { useMediaQuery } from '@/hooks/useMediaQuery'

export const chartColors = {
  primary: 'hsl(var(--primary))',
  /** Second series next to `primary`; distinct hue in every palette. */
  secondary: 'hsl(var(--info))',
  positive: 'hsl(var(--success))',
  negative: 'hsl(var(--destructive))',
  warning: 'hsl(var(--warning))',
  live: 'hsl(var(--live))',
  muted: 'hsl(var(--muted-foreground))',
  foreground: 'hsl(var(--foreground))',
  grid: 'hsl(var(--border))',
  surface: 'hsl(var(--card))',
} as const

/** Categorical order for lines and pies, told apart in both modes. One line per club: a slot belongs to a club as long as it is shown. */
export const clubLines = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'] as const

export const axisTick = { fill: chartColors.muted, fontSize: 12 } as const

/** Spread onto `<Tooltip>`, next to `content={<ChartTooltip />}`. */
export const tooltipProps = { cursor: { fill: 'hsl(var(--muted) / 0.5)' } } as const

/** Spread onto `<Legend>`. The dot carries the colour, the name stays readable text. */
export const legendProps = {
  wrapperStyle: { fontSize: 12 },
  iconType: 'circle',
  iconSize: 8,
  formatter: (name: string) => createElement('span', { style: { color: chartColors.muted } }, name),
} as const

/** Recharts draws its own animations; honour the OS "reduce motion" setting. */
export function useChartMotion() {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  return { isAnimationActive: !reduced, animationDuration: 500 } as const
}
