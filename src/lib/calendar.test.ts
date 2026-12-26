import { expect, it } from 'vitest'

import type { Match } from '@/services/types'
import { makeTeam } from '@/test/fixtures'

import { hasCalendarEntry, matchCalendar } from './calendar'

const NOW = Date.parse('2026-12-24T10:00:00Z')
const match: Match = {
  id: '42', leagueId: 'premier-league', season: '2026-27', matchday: 18, utcDate: '2026-12-26T15:00:00Z', status: 'SCHEDULED',
  homeTeam: { ...makeTeam(0), name: 'Brighton & Hove Albion, Ltd; Ä' }, awayTeam: makeTeam(1), venue: 'Falmer', events: [],
}

it('writes a valid entry with escaped text and short lines', () => {
  const file = matchCalendar(match, { description: 'Premier League', url: `https://example.com/${'x'.repeat(90)}`, city: 'Brighton' }, NOW)
  expect(file).toContain('DTSTART:20261226T150000Z\r\nDTEND:20261226T165500Z\r\n')
  expect(file).toContain('UID:match-42@football-galaxy')
  expect(file).toContain('LOCATION:Falmer\\, Brighton')
  expect(file.replace(/\r\n /g, '')).toContain('SUMMARY:Brighton & Hove Albion\\, Ltd\\; Ä – Test Club 2')
  expect(file.replace(/\r\n /g, '')).toContain('x'.repeat(90))
  for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
})

it('offers no entry for open times, called-off or past matches', () => {
  expect(hasCalendarEntry(match, NOW)).toBe(true)
  expect(hasCalendarEntry({ ...match, timeTbd: true }, NOW)).toBe(false)
  expect(hasCalendarEntry({ ...match, status: 'POSTPONED' }, NOW)).toBe(false)
  expect(hasCalendarEntry(match, Date.parse(match.utcDate) + 1)).toBe(false)
})
