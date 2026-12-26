import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Loader2, Trash2 } from 'lucide-react'

import { AssetImage } from '@/components/shared/AssetImage'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { PlayerPhoto } from '@/components/shared/PlayerPhoto'
import { useLocale } from '@/contexts/LocaleContext'
import { MIN_SEARCH_LENGTH, useFootballSearch } from '@/hooks/queries/search'
import { useFavorites } from '@/hooks/useFavorites'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cups } from '@/lib/competitions'
import { getLeague, leagueCountryKey, leagues } from '@/lib/leagues'
import { addRecentPick, clearRecentPicks, readRecentPicks, type RecentPick } from '@/lib/recentSearches'
import { exploreNav, toolsNav, worldCupNav } from '@/app/navigation'
import { createTeamCrest, initialsFromName } from '@/lib/visualAssets'

const pathOf = (pick: RecentPick) => (pick.kind === 'league' ? `/${pick.leagueId}` : `/${pick.leagueId}/${pick.kind}/${pick.id}`)

/** One club, player or league. `value` must be unique in the whole list, so each group adds its own prefix. */
function PickItem({ value, pick, detail, onSelect }: { value: string; pick: RecentPick; detail: string; onSelect: () => void }) {
  const league = getLeague(pick.leagueId)
  return (
    <CommandItem value={value} onSelect={onSelect}>
      {pick.kind === 'player' ? (
        <PlayerPhoto player={{ id: pick.id, leagueId: pick.leagueId, name: pick.name, photo: pick.image }} color={league.color} size={24} className="mr-2 rounded-full" />
      ) : (
        <AssetImage
          src={pick.kind === 'league' ? league.logo : (pick.image ?? '')}
          fallbackSrc={createTeamCrest(pick.kind === 'league' ? league.abbreviation : initialsFromName(pick.name), league.color, '#f4f4f5', 0)}
          alt=""
          className="mr-2 h-6 w-6 shrink-0 object-contain"
        />
      )}
      <span className="truncate">{pick.name}</span>
      <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">{detail}</span>
    </CommandItem>
  )
}

export default function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  const { t } = useLocale()
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, 250)
  const search = useFootballSearch(open ? debouncedQuery : '')
  const normalized = query.trim().toLowerCase()
  const favorites = useFavorites()
  const [recent, setRecent] = useState(readRecentPicks)

  const go = useCallback(
    (to: string) => {
      void navigate(to)
      onOpenChange(false)
      setQuery('')
    },
    [navigate, onOpenChange],
  )

  const openPick = (pick: RecentPick) => {
    setRecent((current) => addRecentPick(current, pick))
    go(pathOf(pick))
  }

  const navigation = useMemo(
    () => [
      ...cups.map((cup) => ({ to: `/${cup.id}`, label: cup.name })),
      ...[...exploreNav, ...worldCupNav, ...toolsNav].map((item) => ({
        to: item.to,
        label: item.to.startsWith('/world-cup-2026') ? `${t('worldCup2026')} · ${t(item.labelKey)}` : t(item.labelKey),
      })),
    ],
    [t],
  )

  const matches = (text: string) => !normalized || text.toLowerCase().includes(normalized)
  const navItems = navigation.filter((item) => matches(item.label))
  const leagueItems = leagues.filter((league) => matches(`${league.name} ${league.country} ${t(leagueCountryKey[league.id])}`))
  const favoritePicks: RecentPick[] = [
    ...favorites.teams.map((entry) => ({ ...entry, kind: 'team' as const })),
    ...favorites.players.map((entry) => ({ ...entry, kind: 'player' as const })),
  ]
  const teams = normalized.length >= MIN_SEARCH_LENGTH ? (search.data?.teams ?? []).slice(0, 6) : []
  const players = normalized.length >= MIN_SEARCH_LENGTH ? (search.data?.players ?? []).slice(0, 8) : []
  const isSearching = normalized.length >= MIN_SEARCH_LENGTH && (search.isFetching || debouncedQuery.trim().toLowerCase() !== normalized)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) setQuery('')
      }}
    >
      <DialogContent className="top-[max(1rem,8dvh)] translate-y-0 overflow-hidden border-border/70 bg-background p-0 sm:top-1/2 sm:-translate-y-1/2">
        <div className="sr-only">
          <DialogTitle>{t('commandTitle')}</DialogTitle>
          <DialogDescription>{t('commandDescription')}</DialogDescription>
        </div>
        {/* Results come from the server, so cmdk's own fuzzy filter is off. */}
        <Command shouldFilter={false}>
          <div className="flex items-center border-b pr-4">
            <CommandInput
              value={query}
              onValueChange={setQuery}
              className="w-full bg-transparent px-4 py-4 text-base outline-none sm:text-sm"
              placeholder={t('commandSearchPlaceholder')}
            />
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} /> : null}
          </div>
          <CommandList className="max-h-[min(28rem,70dvh)] overflow-y-auto p-2">
            {!isSearching ? (
              <CommandEmpty className="p-4 text-sm text-muted-foreground">
                {search.isError ? t('searchUnavailable') : t('commandEmpty')}
              </CommandEmpty>
            ) : null}

            {!normalized && recent.length ? (
              <CommandGroup heading={t('recentSearches')}>
                {recent.map((pick) => (
                  <PickItem
                    key={`${pick.kind}-${pick.id}`}
                    value={`recent-${pick.kind}-${pick.id}`}
                    pick={pick}
                    detail={pick.kind === 'league' ? t(leagueCountryKey[pick.leagueId]) : getLeague(pick.leagueId).name}
                    onSelect={() => openPick(pick)}
                  />
                ))}
                <CommandItem
                  value="recent-clear"
                  className="text-muted-foreground"
                  onSelect={() => {
                    clearRecentPicks()
                    setRecent([])
                  }}
                >
                  <Trash2 className="mx-1 mr-3 size-4" aria-hidden />
                  {t('clearRecentSearches')}
                </CommandItem>
              </CommandGroup>
            ) : null}

            {!normalized && favoritePicks.length ? (
              <CommandGroup heading={t('favorites')}>
                {favoritePicks.map((pick) => (
                  <PickItem
                    key={`${pick.kind}-${pick.id}`}
                    value={`favorite-${pick.kind}-${pick.id}`}
                    pick={pick}
                    detail={getLeague(pick.leagueId).name}
                    // Already one tap away here, so it does not take a recent slot.
                    onSelect={() => go(pathOf(pick))}
                  />
                ))}
              </CommandGroup>
            ) : null}

            {navItems.length ? (
              <CommandGroup heading={t('quickNavigation')}>
                {navItems.map((item) => (
                  <CommandItem key={item.to} value={item.to} onSelect={() => go(item.to)}>
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}

            {leagueItems.length ? (
              <CommandGroup heading={t('leaguesGroup', { count: leagueItems.length })}>
                {leagueItems.map((league) => {
                  const pick: RecentPick = { kind: 'league', id: league.id, leagueId: league.id, name: league.name }
                  return <PickItem key={league.id} value={`league-${league.id}`} pick={pick} detail={t(leagueCountryKey[league.id])} onSelect={() => openPick(pick)} />
                })}
              </CommandGroup>
            ) : null}

            {teams.length ? (
              <CommandGroup heading={t('teamsGroup', { count: teams.length })}>
                {teams.map((team) => (
                  <PickItem
                    key={team.id}
                    value={`team-${team.id}`}
                    pick={team}
                    detail={getLeague(team.leagueId).name}
                    onSelect={() => openPick({ kind: 'team', id: team.id, leagueId: team.leagueId, name: team.name, image: team.image })}
                  />
                ))}
              </CommandGroup>
            ) : null}

            {players.length ? (
              <CommandGroup heading={t('playersGroup', { count: players.length })}>
                {players.map((player) => (
                  <PickItem
                    key={player.id}
                    value={`player-${player.id}`}
                    pick={player}
                    detail={player.subtitle ?? getLeague(player.leagueId).name}
                    onSelect={() => openPick({ kind: 'player', id: player.id, leagueId: player.leagueId, name: player.name, image: player.image })}
                  />
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
