import { useCallback } from 'react'

import { toast } from '@/components/ui/toast'
import { useLocale } from '@/contexts/LocaleContext'

/** Opens the share sheet, or copies the link where there is none. */
export function useShareLink() {
  const { t } = useLocale()
  return useCallback(
    async (title: string, url: string) => {
      try {
        if (typeof navigator.share === 'function') {
          await navigator.share({ title, url })
          return
        }
        await navigator.clipboard.writeText(url)
        toast({ title: t('linkCopied'), description: title, variant: 'success' })
      } catch (error) {
        // Closing the share sheet is no failure.
        if (error instanceof DOMException && error.name === 'AbortError') return
        toast({ title: t('linkNotCopied'), description: url })
      }
    },
    [t],
  )
}
