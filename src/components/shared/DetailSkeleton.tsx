import { BackButton } from '@/components/shared/BackButton'
import { Skeleton } from '@/components/ui/skeleton'
import { useLocale } from '@/contexts/LocaleContext'

/** Placeholder in the shape of a club or player page, so nothing jumps when the data arrives. */
export function DetailSkeleton({ kind, backTo }: { kind: 'team' | 'player'; backTo: string }) {
  const { t } = useLocale()
  const isTeam = kind === 'team'
  return (
    <div className="space-y-4" aria-busy="true">
      <span role="status" className="sr-only">{t('loading')}</span>
      <section className={isTeam ? 'stat-card p-5 sm:p-6' : 'stat-card p-4'}>
        <BackButton variant="icon" fallbackTo={backTo} className="mb-3" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Skeleton className={isTeam ? 'size-20 rounded-lg' : 'size-24 rounded-lg'} />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-8 w-56 max-w-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-11 w-40 rounded-md" />
        </div>
        {isTeam ? (
          <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((tile) => <Skeleton key={tile} className="h-[5.5rem] rounded-lg" />)}
          </div>
        ) : null}
      </section>
      <Skeleton className={isTeam ? 'h-[3.25rem] rounded-md sm:w-96' : 'h-5 w-56'} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.72fr)]">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  )
}
