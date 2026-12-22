import { WifiOff } from 'lucide-react'

import { useLocale } from '@/contexts/LocaleContext'
import { useIsOnline } from '@/hooks/useIsOnline'

/** Says once, for the whole app, that the numbers are the last saved ones. */
export function OfflineBanner() {
  const { t } = useLocale()
  if (useIsOnline()) return null
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning-fg">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      <p>{t('offlineHint')}</p>
    </div>
  )
}
