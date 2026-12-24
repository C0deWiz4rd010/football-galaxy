import { useCallback, useMemo } from 'react'

import { useSearchParams } from 'react-router-dom'

import { isLeagueId } from '@/lib/leagues'
import type { LeagueId } from '@/services/types'

export const MAX_ENTRIES = 4
const SLOTS = Array.from({ length: MAX_ENTRIES }, (_, slot) => slot)

export interface Entry {
  /** Place in the address; keeps its colour when others leave. */
  slot: number
  id: string
  leagueId: LeagueId
}

const KEYS = { players: ['p', 'l'], teams: ['t', 'tl'] } as const

/** The compared players (`p1`, `l1` …) or clubs (`t1`, `tl1` …) in the address, so a link shares them. */
export function useCompareEntries(kind: keyof typeof KEYS) {
  const [params, setParams] = useSearchParams()
  const [idKey, leagueKey] = KEYS[kind]
  const entries = useMemo(() => {
    const seen = new Set<string>()
    return SLOTS.flatMap((slot): Entry[] => {
      const id = params.get(`${idKey}${slot + 1}`)
      const leagueId = params.get(`${leagueKey}${slot + 1}`)
      if (!id || !isLeagueId(leagueId ?? undefined) || seen.has(id)) return []
      seen.add(id)
      return [{ slot, id, leagueId: leagueId as LeagueId }]
    })
  }, [idKey, leagueKey, params])

  const add = useCallback(
    (entry: { id: string; leagueId: LeagueId }) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          const slot = SLOTS.find((index) => !entries.some((item) => item.slot === index))
          if (slot === undefined) return previous
          next.set(`${idKey}${slot + 1}`, entry.id)
          next.set(`${leagueKey}${slot + 1}`, entry.leagueId)
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [entries, idKey, leagueKey, setParams],
  )
  const remove = useCallback(
    (slot: number) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          next.delete(`${idKey}${slot + 1}`)
          next.delete(`${leagueKey}${slot + 1}`)
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [idKey, leagueKey, setParams],
  )
  return { entries, add, remove }
}
