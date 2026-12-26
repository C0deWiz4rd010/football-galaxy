import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'

import { isLoaded, loadMessages, LOCALE_KEY, type Locale, messagesFor, storedLocale } from '@/i18n/catalogs'
import type { MessageKey } from '@/i18n/de'

export type { Locale, MessageKey }

interface LocaleContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined)

/** Date helpers read the language from <html lang>, so it must be set before the next render. */
function applyLanguage(locale: Locale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  return locale
}

export function LocaleProvider({ children }: PropsWithChildren) {
  // main.tsx loads the stored language first; without its texts the app starts in German.
  const [locale, setLocaleState] = useState<Locale>(() => applyLanguage(isLoaded(storedLocale()) ? storedLocale() : 'de'))
  // While English loads, a second click must win over the first.
  const wanted = useRef(locale)
  const setLocale = useCallback((next: Locale) => {
    wanted.current = next
    void loadMessages(next)
      .then(() => {
        if (wanted.current !== next) return
        setLocaleState(applyLanguage(next))
        // Only a choice is stored: starting in German because English did not load is none.
        try {
          window.localStorage.setItem(LOCALE_KEY, next)
        } catch {
          // Not persisted; the choice still applies for this visit.
        }
      })
      // Offline and never loaded: the language stays as it is.
      .catch(() => undefined)
  }, [])

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      const raw = messagesFor(locale)[key] ?? key
      if (!vars) return raw
      return raw.replace(/\{(\w+)\}/g, (_, name: string) =>
        Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : `{${name}}`,
      )
    },
    [locale],
  )

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const context = useContext(LocaleContext)

  if (!context) {
    throw new Error('useLocale must be used within LocaleProvider')
  }

  return context
}

/** For UI primitives that may render outside the provider (tests, portals). */
export function useOptionalLocale() {
  return useContext(LocaleContext)
}
