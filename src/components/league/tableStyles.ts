import type { Zone } from '@/lib/tableZones'

export const zoneBar: Record<Zone, string> = {
  ucl: 'bg-zone-ucl',
  'ucl-q': 'bg-zone-ucl/50',
  uel: 'bg-zone-uel',
  uecl: 'bg-zone-uecl',
  playoff: 'bg-zone-rel/50',
  rel: 'bg-zone-rel',
}

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value))

/** Chips for won, drawn and lost matches; the letter beside the colour carries the meaning. */
export const resultTone = {
  W: 'bg-result-win text-white',
  D: 'bg-result-draw text-black',
  L: 'bg-result-loss text-white',
} as const
