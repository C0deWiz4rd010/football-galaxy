import { Suspense, useState } from 'react'

import { Star } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { useLazyDialog } from '@/hooks/useLazyDialog'
import { lazyWithReload } from '@/lib/lazyWithReload'

const ClubPickerDialog = lazyWithReload(() => import('./ClubPickerDialog'))

const storageKey = 'football-welcome-skipped'

function wasSkipped(): boolean {
  try {
    return localStorage.getItem(storageKey) === '1'
  } catch {
    return false
  }
}

/** Invitation on the first visit to choose favourite clubs; gone once a club is followed or it was skipped. */
export default function WelcomeClubPicker() {
  const { t } = useLocale()
  const { teams } = useFavorites()
  const dialog = useLazyDialog()
  const [skipped, setSkipped] = useState(wasSkipped)

  const skip = () => {
    try {
      localStorage.setItem(storageKey, '1')
    } catch {
      // Storage blocked: skipped for this visit only.
    }
    setSkipped(true)
    // The button disappears with the card; keep keyboard users in the page.
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  return (
    <>
      {/* Stays behind the open dialog, so choosing the first club does not shift the page. */}
      {dialog.open || (!teams.length && !skipped) ? (
        <section aria-labelledby="welcome-heading" className="stat-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Star className="mt-0.5 size-5 shrink-0 text-warning-fg" aria-hidden />
            <div className="min-w-0">
              <h2 id="welcome-heading" className="font-semibold tracking-tight">
                {t('welcomeTitle')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('welcomeBody')}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" onClick={() => dialog.setOpen(true)}>
              {t('chooseClubs')}
            </Button>
            <Button variant="ghost" className="h-11" onClick={skip}>
              {t('welcomeSkip')}
            </Button>
          </div>
        </section>
      ) : null}
      {dialog.mounted ? (
        <Suspense fallback={null}>
          <ClubPickerDialog open={dialog.open} onOpenChange={dialog.setOpen} />
        </Suspense>
      ) : null}
    </>
  )
}
