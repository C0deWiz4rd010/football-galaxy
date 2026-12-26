import { useMemo, useRef, useState } from 'react'

import { Check, Plus } from 'lucide-react'

import { AssetImage } from '@/components/shared/AssetImage'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/StatusStates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'
import { useLeagueSummary } from '@/hooks/queries/football'
import { useFavorites } from '@/hooks/useFavorites'
import { getCrestSources } from '@/lib/assetSources'
import { defaultLeagueId, leagues } from '@/lib/leagues'
import { cn } from '@/lib/utils'
import { createTeamCrest } from '@/lib/visualAssets'
import type { LeagueId } from '@/services/types'

function ClubGrid({ leagueId }: { leagueId: LeagueId }) {
  const { locale, t } = useLocale()
  const favorites = useFavorites()
  const { data, isPending, refetch } = useLeagueSummary(leagueId)
  const clubs = useMemo(() => [...(data?.teams ?? [])].sort((a, b) => a.name.localeCompare(b.name, locale)), [data, locale])

  if (isPending) {
    return (
      <div role="status" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <span className="sr-only">{t('loading')}</span>
        {Array.from({ length: 12 }, (_, index) => (
          <Skeleton key={index} className="h-12" />
        ))}
      </div>
    )
  }
  if (!data) return <ErrorState onRetry={() => void refetch()} />
  if (!clubs.length) return <EmptyState title={t('noClubsFound')} description={t('noClubsFoundHint')} />

  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {clubs.map((club) => {
        const active = favorites.isFavorite('team', club.id)
        const Icon = active ? Check : Plus
        return (
          <li key={club.id}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => favorites.toggle('team', { id: club.id, leagueId: club.leagueId, name: club.name, image: club.crest })}
              className={cn(
                'flex min-h-12 w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active ? 'border-primary bg-primary/10 font-semibold' : 'border-border/60 hover:bg-foreground/5',
              )}
            >
              <AssetImage
                src={club.crest}
                fallbackSrc={[...getCrestSources(club), createTeamCrest(club.shortName, club.primaryColor, club.secondaryColor)]}
                alt=""
                width={28}
                height={28}
                className="size-7 shrink-0 object-contain"
              />
              <span className="min-w-0 flex-1 break-words">{club.name}</span>
              <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Follow clubs league by league; only the chosen league is loaded. */
export default function ClubPickerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useLocale()
  const { teams } = useFavorites()
  const [leagueId, setLeagueId] = useState<LeagueId>(teams[0]?.leagueId ?? defaultLeagueId)
  const opener = useRef<Element | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-4 sm:p-6"
        onOpenAutoFocus={() => {
          opener.current = document.activeElement
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // The first chosen club removes the button that opened the dialog.
          const target = opener.current?.isConnected && opener.current !== document.body ? opener.current : document.getElementById('main')
          if (target instanceof HTMLElement) target.focus({ preventScroll: true })
        }}
      >
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-lg font-semibold tracking-tight">{t('chooseClubs')}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{t('chooseClubsHint')}</DialogDescription>
        </DialogHeader>
        <div role="group" aria-label={t('league')} className="flex flex-wrap gap-2">
          {leagues.map((league) => (
            <button
              key={league.id}
              type="button"
              aria-pressed={league.id === leagueId}
              onClick={() => setLeagueId(league.id)}
              className={cn(
                'app-pill inline-flex min-h-11 items-center gap-2 px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                league.id === leagueId ? 'border-primary bg-primary/10 font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {league.name}
            </button>
          ))}
        </div>
        {/* Keeps its height while a league loads, so the dialog does not jump. */}
        <div className="min-h-64">
          <ClubGrid leagueId={leagueId} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground">
            {t('clubsChosen', { count: teams.length })}
          </p>
          <DialogClose asChild>
            <Button className="h-11">{t('pickerDone')}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
