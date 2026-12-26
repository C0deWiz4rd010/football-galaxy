/**
 * Pairs the clubs of one league across two data sources by name ("FC Cologne"
 * and "1. FC Köln"). The sources share no ids.
 *
 * Used by scripts/update-season-data.mjs and scripts/verify-live-data.mjs, which
 * load this file directly, so it has no imports.
 */

const NOISE = new Set([
  'fc', 'cf', 'ac', 'as', 'sc', 'ss', 'us', 'rc', 'cd', 'ud', 'sd', 'sv', 'afc', 'ssc', 'vfb', 'vfl', 'tsg', 'rcd', 'ca',
  'de', 'la', 'le', 'and', 'club', '1', '1899', '04', '05', '07', '1846', '1907', '1909', '1913',
])

/** Name tokens without accents, legal-form noise or common words. */
function tokens(name: string): string[] {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/munchen/g, 'munich')
    .replace(/koln/g, 'cologne')
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !NOISE.has(token))
}

function similarity(a: string[], b: string[]): number {
  const left = new Set(a.flatMap(tokens))
  const right = new Set(b.flatMap(tokens))
  const shared = [...left].filter(
    (token) => right.has(token) || [...right].some((other) => other.startsWith(token) || token.startsWith(other)),
  ).length
  return shared / Math.max(1, Math.min(left.size, right.size))
}

/**
 * Separates candidates that share every token of the shorter name: "Barcelona"
 * fits both "FC Barcelona" and "RCD Espanyol de Barcelona", but only the first
 * has nothing left over.
 */
function closeness(a: string[], b: string[]): number {
  let best = 0
  for (const left of a.map((name) => new Set(tokens(name)))) {
    for (const right of b.map((name) => new Set(tokens(name)))) {
      const shared = [...left].filter((token) => right.has(token)).length
      best = Math.max(best, shared / Math.max(1, left.size, right.size))
    }
  }
  return best
}

export interface ClubPairs<L, R> {
  pairs: Array<{ left: L; right: R }>
  unmatchedLeft: L[]
  unmatchedRight: R[]
}

/** Best match first, each club used once; leftovers are reported, not guessed. */
export function pairClubs<L extends { names: string[] }, R extends { names: string[] }>(left: L[], right: R[]): ClubPairs<L, R> {
  const candidates = left
    .flatMap((a) => right.map((b) => ({ left: a, right: b, score: similarity(a.names, b.names), closeness: closeness(a.names, b.names) })))
    .filter((candidate) => candidate.score >= 0.5)
    .sort((a, b) => b.score - a.score || b.closeness - a.closeness)
  const usedLeft = new Set<L>()
  const usedRight = new Set<R>()
  const pairs: Array<{ left: L; right: R }> = []
  for (const candidate of candidates) {
    if (usedLeft.has(candidate.left) || usedRight.has(candidate.right)) continue
    usedLeft.add(candidate.left)
    usedRight.add(candidate.right)
    pairs.push({ left: candidate.left, right: candidate.right })
  }
  return {
    pairs,
    unmatchedLeft: left.filter((club) => !usedLeft.has(club)),
    unmatchedRight: right.filter((club) => !usedRight.has(club)),
  }
}
