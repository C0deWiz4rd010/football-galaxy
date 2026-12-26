import { useState } from 'react'

import { isCompetitionId } from '@/lib/competitions'
import type { CompetitionId } from '@/services/types'

const STORAGE_KEY = 'football-today-collapsed'

function readCollapsed(): CompetitionId[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter(isCompetitionId) : []
  } catch {
    return []
  }
}

/** Competitions folded away on the start page, remembered on this device. */
export function useCollapsedLeagues(): [CompetitionId[], (leagueId: CompetitionId) => void] {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggle = (leagueId: CompetitionId) => {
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
