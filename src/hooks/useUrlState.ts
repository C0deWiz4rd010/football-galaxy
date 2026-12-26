import { useCallback, useEffect, useState } from 'react'

import { useLocation, useSearchParams } from 'react-router-dom'

/** Filter changes replace the history entry and keep the scroll position. */
const NAVIGATION = { replace: true, preventScrollReset: true } as const

/** Typing pauses this long before the address follows. */
const TEXT_DELAY_MS = 300

/**
 * Changes made in the same tick, written as one navigation. The router's
 * setter does not queue: a second call would start from the old address and
 * undo the first one.
 */
let queued: Map<string, string | undefined> | null = null

/** One raw URL parameter; an empty value removes it. The caller validates what it reads. */
export function useUrlParam(key: string): [string | null, (value: string | undefined) => void] {
  const [params, setParams] = useSearchParams()
  const setValue = useCallback(
    (value: string | undefined) => {
      if (queued) {
        queued.set(key, value)
        return
      }
      const changes = new Map([[key, value]])
      queued = changes
      queueMicrotask(() => {
        queued = null
        setParams((previous) => {
          const next = new URLSearchParams(previous)
          for (const [name, change] of changes) {
            if (change) next.set(name, change)
            else next.delete(name)
          }
          return next
        }, NAVIGATION)
      })
    },
    [key, setParams],
  )
  return [params.get(key), setValue]
}

/**
 * A choice (filter, sort order, tab) kept in the URL, so links share it and
 * "back" restores it. Unknown values fall back to `fallback`, which itself
 * never appears in the URL.
 */
export function useUrlState<T extends string>(key: string, allowed: readonly T[], fallback: T): [T, (value: T) => void] {
  const [raw, setRaw] = useUrlParam(key)
  const value = allowed.find((option) => option === raw) ?? fallback
  const setValue = useCallback((next: T) => setRaw(next === fallback ? undefined : next), [fallback, setRaw])
  return [value, setValue]
}

interface TextBox {
  text: string
  /** The page and URL value that `text` already accounts for. */
  path: string
  known: string
  /** Our own write that the URL does not show yet. */
  sent: string | null
}

/**
 * Free text (search box) in the URL: instant for the input, delayed for the
 * address. When something else changes the address (back, a link), the box
 * follows it and the pending write is dropped.
 */
export function useUrlText(key: string): [string, (value: string) => void] {
  const [raw, setRaw] = useUrlParam(key)
  const { pathname } = useLocation()
  const inUrl = raw ?? ''
  const [box, setBox] = useState<TextBox>({ text: inUrl, path: pathname, known: inUrl, sent: null })
  if (box.known !== inUrl || box.path !== pathname) {
    // Our own write arriving must not touch what was typed in the meantime.
    const isOwnWrite = box.path === pathname && box.sent === inUrl
    setBox({ text: isOwnWrite ? box.text : inUrl, path: pathname, known: inUrl, sent: null })
  }

  const { text, known, sent } = box
  useEffect(() => {
    const next = text.trim()
    if (next === known || next === sent) return
    const timer = window.setTimeout(() => {
      setBox((current) => ({ ...current, sent: next }))
      setRaw(next)
    }, TEXT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [known, sent, setRaw, text])

  const setText = useCallback((value: string) => setBox((current) => ({ ...current, text: value })), [])
  return [text, setText]
}
