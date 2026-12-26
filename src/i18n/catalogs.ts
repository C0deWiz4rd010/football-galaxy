import { de, type Messages } from './de'

export type Locale = 'de' | 'en'

export const LOCALE_KEY = 'football-galaxy-locale'

/** German ships with the app; English loads when it is chosen, which keeps it out of the start-up size. */
const catalogs: Partial<Record<Locale, Messages>> = { de }

/** The texts of a language, German until they are loaded. */
export const messagesFor = (locale: Locale): Messages => catalogs[locale] ?? de

export const isLoaded = (locale: Locale) => Boolean(catalogs[locale])

export async function loadMessages(locale: Locale): Promise<void> {
  if (locale === 'en' && !catalogs.en) catalogs.en = (await import('./en')).en
}

export function storedLocale(): Locale {
  // Storage can be blocked (private mode, strict cookie settings): default to German.
  try {
    return window.localStorage.getItem(LOCALE_KEY) === 'en' ? 'en' : 'de'
  } catch {
    return 'de'
  }
}
