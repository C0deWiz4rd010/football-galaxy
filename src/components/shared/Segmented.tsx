import { cn } from '@/lib/utils'

/** A small set of views to switch between; scrolls sideways when it does not fit. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: { label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn('flex w-fit max-w-full overflow-x-auto rounded-full border border-border/60 p-1', className)}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            'min-h-11 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            value === option ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
