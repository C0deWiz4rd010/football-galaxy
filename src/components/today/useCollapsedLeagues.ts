import { useState } from 'react'

import { isLeagueId } from '@/lib/leagues'
import type { LeagueId } from '@/services/types'

const STORAGE_KEY = 'football-today-collapsed'

function readCollapsed(): LeagueId[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter(isLeagueId) : []
  } catch {
    return []
  }
}

/** Leagues folded away on the start page, remembered on this device. */
export function useCollapsedLeagues(): [LeagueId[], (leagueId: LeagueId) => void] {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggle = (leagueId: LeagueId) => {
    const next = collapsed.includes(leagueId) ? collapsed.filter((id) => id !== leagueId) : [...collapsed, leagueId]
    setCollapsed(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage full or blocked: applies to this visit only.
    }
  }
  return [collapsed, toggle]
}
