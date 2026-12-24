import type { Match } from '@/services/types'

/** Kick-off to final whistle with half-time and stoppage time; feeds name no end. */
const MATCH_MS = 115 * 60_000

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '')
const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** RFC 5545: lines of at most 75 bytes, continued with a leading space. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  let folded = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 75) {
      folded += '\r\n '
      bytes = 1
    }
    folded += char
    bytes += size
  }
  return folded
}

/** A match gets a calendar entry only once its kick-off is fixed and still ahead. */
export const hasCalendarEntry = (match: Match, now: number) => match.status === 'SCHEDULED' && !match.timeTbd && Date.parse(match.utcDate) > now

/** The match as an iCalendar file. The id stays the same, so a second import moves the entry. */
export function matchCalendar(match: Match, details: { description: string; url: string; city?: string }, now: number): string {
  const start = Date.parse(match.utcDate)
  const place = [match.venue, details.city].filter(Boolean).join(', ')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Football Galaxy//Match//EN',
    'BEGIN:VEVENT',
    `UID:match-${match.id}@football-galaxy`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + MATCH_MS)}`,
    `SUMMARY:${escapeText(`${match.homeTeam.name} – ${match.awayTeam.name}`)}`,
    ...(place ? [`LOCATION:${escapeText(place)}`] : []),
    `DESCRIPTION:${escapeText(details.description)}`,
    `URL:${details.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n')
}
