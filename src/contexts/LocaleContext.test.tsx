import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { LOCALE_KEY, loadMessages } from '@/i18n/catalogs'

import { LocaleProvider, useLocale } from './LocaleContext'

vi.mock('@/i18n/catalogs', async (original) => ({ ...(await original<typeof import('@/i18n/catalogs')>()), loadMessages: vi.fn(async () => undefined) }))

const load = vi.mocked(loadMessages)

beforeEach(() => localStorage.clear())
afterEach(() => vi.clearAllMocks())

it('keeps the stored language when its texts did not load', () => {
  localStorage.setItem(LOCALE_KEY, 'en')
  renderHook(() => useLocale(), { wrapper: LocaleProvider })
  expect(localStorage.getItem(LOCALE_KEY)).toBe('en')
})

it('lets the last choice win while the other language is still loading', async () => {
  let finish = () => {}
  load.mockImplementation((locale) => (locale === 'en' ? new Promise<undefined>((resolve) => { finish = () => resolve(undefined) }) : Promise.resolve(undefined)) as never)
  const { result } = renderHook(() => useLocale(), { wrapper: LocaleProvider })
  await act(async () => { result.current.setLocale('en') })
  await act(async () => { result.current.setLocale('de') })
  await act(async () => finish())
  expect(result.current.locale).toBe('de')
  expect(localStorage.getItem(LOCALE_KEY)).toBe('de')
})
