import { useState } from 'react'

import { Loader2 } from 'lucide-react'

import { AssetImage } from '@/components/shared/AssetImage'
import { PlayerPhoto } from '@/components/shared/PlayerPhoto'
import { useLocale } from '@/contexts/LocaleContext'
import { MIN_SEARCH_LENGTH, useFootballSearch } from '@/hooks/queries/search'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { getLeague } from '@/lib/leagues'
import { cn } from '@/lib/utils'
import { createTeamCrest, initialsFromName } from '@/lib/visualAssets'
import type { SearchHit } from '@/services/espn/search'

/** Search box that adds a player or club to the comparison. */
export function EntityPicker({ kind, taken, onPick }: { kind: 'player' | 'team'; taken: ReadonlySet<string>; onPick: (hit: SearchHit) => void }) {
  const { t } = useLocale()
  const [query, setQuery] = useState('')
  const search = useFootballSearch(useDebouncedValue(query, 250))
  const wanted = query.trim().length >= MIN_SEARCH_LENGTH
  const results = (wanted ? (kind === 'player' ? search.data?.players : search.data?.teams) ?? [] : []).filter((hit) => !taken.has(hit.id)).slice(0, 8)
  const [active, setActive] = useState(-1)
  const activeIndex = active < results.length ? active : -1
  const label = t(kind === 'player' ? 'addPlayer' : 'addClub')

  const pick = (hit: SearchHit) => {
    onPick(hit)
    setQuery('')
    setActive(-1)
  }

  // ARIA combobox: focus stays in the input, arrows move the active option.
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault()
      setActive((activeIndex + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault()
      setActive(activeIndex <= 0 ? results.length - 1 : activeIndex - 1)
    } else if (event.key === 'Enter' && results.length) {
      event.preventDefault()
      pick(results[Math.max(0, activeIndex)]!)
    } else if (event.key === 'Escape') {
      setQuery('')
    }
  }

  return (
    <div className="relative w-full max-w-md">
      <label htmlFor="compare-search" className="sr-only">{label}</label>
      <input
        id="compare-search"
        type="search"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="compare-results"
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `compare-result-${activeIndex}` : undefined}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
        placeholder={`${label} …`}
        autoComplete="off"
        className="h-11 w-full rounded-md border bg-background/70 px-3 pr-9 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
      />
      {search.isFetching ? <Loader2 className="absolute right-3 top-3.5 size-4 animate-spin text-muted-foreground" aria-hidden /> : null}
      {results.length ? (
        <ul id="compare-results" role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-sticky mt-1 max-h-96 overflow-y-auto rounded-lg border bg-popover p-1 shadow-fg-3">
          {results.map((hit, index) => {
            const { abbreviation, color } = getLeague(hit.leagueId)
            return (
              <li
                key={hit.id}
                id={`compare-result-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                // mousedown keeps focus in the input; click selects.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(hit)}
                onMouseEnter={() => setActive(index)}
                className={cn('flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm', index === activeIndex && 'bg-foreground/8')}
              >
                {kind === 'player' ? (
                  <PlayerPhoto player={{ id: hit.id, leagueId: hit.leagueId, name: hit.name, photo: hit.image }} color={color} size={32} className="rounded-full" />
                ) : (
                  <AssetImage src={hit.image} fallbackSrc={createTeamCrest(initialsFromName(hit.name))} alt="" className="size-8 shrink-0 object-contain" />
                )}
                <span className="min-w-0 flex-1 truncate">{hit.name}</span>
                <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{hit.subtitle ?? abbreviation}</span>
              </li>
            )
          })}
        </ul>
      ) : wanted && !search.isFetching ? (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {t(search.isError ? 'searchUnavailable' : kind === 'player' ? 'noPlayersFound' : 'noTeamsFound')}
        </p>
      ) : null}
    </div>
  )
}
