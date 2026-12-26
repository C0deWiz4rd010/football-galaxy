import type { TooltipProps } from 'recharts'

type Value = number | string

/** The one tooltip of all charts: colour as a dot, name and value as readable text. */
export function ChartTooltip({ active, payload, label, labelFormatter, formatter, itemSorter }: TooltipProps<Value, string>) {
  const rows = payload?.filter((item) => item.value !== undefined && item.value !== null) ?? []
  if (!active || rows.length === 0) return null
  if (typeof itemSorter === 'function') rows.sort((a, b) => Number(itemSorter(a)) - Number(itemSorter(b)))
  const title = labelFormatter ? labelFormatter(label, rows) : label
  return (
    <div className="rounded-lg border border-border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-fg-3">
      {title === undefined || title === '' ? null : <p className="mb-1 font-semibold">{title}</p>}
      <ul className="space-y-0.5">
        {rows.map((item, index) => (
          <li key={String(item.dataKey ?? item.name)} className="flex items-center gap-2">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: (item.payload as { color?: string })?.color ?? item.color }} />
            <span className="text-muted-foreground">{item.name}</span>
            <span className="ml-auto pl-2 font-semibold tabular-nums">{formatter ? formatter(item.value!, item.name!, item, index, rows) : item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
