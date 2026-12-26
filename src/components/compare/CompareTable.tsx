import type { ReactNode } from 'react'

import { useLocale } from '@/contexts/LocaleContext'
import { cn, formatNumber } from '@/lib/utils'

export interface CompareRow {
  label: string
  /** One per column; undefined where the number is not known. */
  values: Array<number | undefined>
  /** Which value stands out. Leave it out where a comparison would mislead. */
  best?: 'high' | 'low'
  digits?: number
  render?: (index: number) => ReactNode
}

/** Entries side by side: the name of a number stands above its row, so four columns fit on a phone. */
export function CompareTable({ caption, heads, rows }: { caption: string; heads: ReactNode[]; rows: CompareRow[] }) {
  const { t } = useLocale()
  return (
    <table className="w-full table-fixed">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {heads.map((head, index) => (
            <th key={index} scope="col" className="px-1 pb-3 align-top font-normal">{head}</th>
          ))}
        </tr>
      </thead>
      {rows.map(({ label, values, best, digits = 0, render }) => {
        const known = values.filter((value): value is number => value !== undefined)
        const top = best && known.length > 1 && new Set(known).size > 1 ? (best === 'high' ? Math.max(...known) : Math.min(...known)) : undefined
        return (
          <tbody key={label} className="border-t border-border/50">
            <tr>
              <th scope="rowgroup" colSpan={heads.length} className="pt-2.5 text-center text-xs font-medium text-muted-foreground">{label}</th>
            </tr>
            <tr>
              {values.map((value, index) => (
                <td key={index} className="px-1 pb-2.5 pt-1 text-center">
                  {render ? (
                    render(index)
                  ) : (
                    <span className={cn('inline-block rounded-sm px-2 py-0.5 text-base tabular-nums', value !== undefined && value === top ? 'bg-primary/15 font-bold' : 'text-foreground/80')}>
                      {value === undefined ? '–' : formatNumber(value, digits)}
                      {value !== undefined && value === top ? <span className="sr-only"> ({t('bestValue')})</span> : null}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        )
      })}
    </table>
  )
}
