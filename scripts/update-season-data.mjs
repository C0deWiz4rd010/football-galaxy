#!/usr/bin/env node
/**
 * Writes the facts of a season that no longer change, from free sources
 * without a key. Run once when the fixtures of a new season are out:
 *
 *   node scripts/update-season-data.mjs
 *
 * - src/data/matchdays/<league>.json: the matchday of every pairing. ESPN has
 *   no matchday numbers; OpenLigaDB (Bundesliga) and TheSportsDB (the others)
 *   do. A pairing keeps its matchday when the match is moved.
 * - src/data/clubColors.json: club colours. ESPN's club list has them but does
 *   not allow browsers to read it, so the app cannot ask for them itself.
 *
 * A league is only written when it is complete: every pairing once, every club
 * once per matchday. Needs Node 22.18+ (loads a TypeScript helper directly).
 */
import { mkdirSync, writeFileSync } from 'node:fs'

import { pairClubs } from '../src/lib/clubMatching.ts'

const LEAGUES = [
  { id: 'bundesliga', espn: 'ger.1' },
  { id: 'premier-league', espn: 'eng.1', sportsDb: 4328 },
  { id: 'la-liga', espn: 'esp.1', sportsDb: 4335 },
  { id: 'serie-a', espn: 'ita.1', sportsDb: 4332 },
  { id: 'ligue-1', espn: 'fra.1', sportsDb: 4334 },
]
/** TheSportsDB's free key answers about ten requests a minute, so the run takes some 15 minutes. */
const PAUSE_MS = 6_500

const now = new Date()
/** The app's season rule: a new season starts on 1 July. */
const season = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function getJson(url, tries = 6) {
  const response = await fetch(url)
  if (response.ok) return response.json()
  if (tries > 1 && (response.status === 429 || response.status >= 500)) {
    await wait(65_000)
    return getJson(url, tries - 1)
  }
  throw new Error(`${response.status} for ${url}`)
}

async function espnClubs(slug) {
  const payload = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams`)
  return payload.sports[0].leagues[0].teams.map(({ team }) => ({
    id: team.id,
    names: [team.displayName, team.shortDisplayName, team.name].filter(Boolean),
    colors: [team.color, team.alternateColor].filter(Boolean),
  }))
}

/** `{ round, home, away }` with the source's club names. */
async function fixturesOf(league, rounds) {
  if (!league.sportsDb) {
    const matches = await getJson(`https://api.openligadb.de/getmatchdata/bl1/${season}`)
    return matches.map((match) => ({ round: match.group.groupOrderID, home: match.team1.teamName, away: match.team2.teamName }))
  }
  const fixtures = []
  for (let round = 1; round <= rounds; round += 1) {
    const payload = await getJson(`https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=${league.sportsDb}&r=${round}&s=${season}-${season + 1}`)
    for (const event of payload.events ?? []) fixtures.push({ round, home: event.strHomeTeam, away: event.strAwayTeam })
    await wait(PAUSE_MS)
  }
  return fixtures
}

function problemsOf(rounds, clubs) {
  const problems = []
  rounds.forEach((pairings, index) => {
    const ids = pairings.flatMap((pairing) => pairing.split('-'))
    if (ids.length !== clubs.length || new Set(ids).size !== clubs.length) problems.push(`matchday ${index + 1}: ${pairings.length} matches, ${new Set(ids).size} clubs`)
  })
  const all = rounds.flat()
  if (new Set(all).size !== clubs.length * (clubs.length - 1)) problems.push(`${new Set(all).size} pairings, expected ${clubs.length * (clubs.length - 1)}`)
  return problems
}

mkdirSync('src/data/matchdays', { recursive: true })
const clubsOf = Object.fromEntries(await Promise.all(LEAGUES.map(async (league) => [league.id, await espnClubs(league.espn)])))
const colors = Object.values(clubsOf).flat().filter((club) => club.colors.length).map((club) => [club.id, club.colors])
writeFileSync('src/data/clubColors.json', `${JSON.stringify(Object.fromEntries(colors))}\n`)
console.log(`${colors.length} club colours`)

let failed = false
for (const league of LEAGUES) {
  const clubs = clubsOf[league.id]
  const count = (clubs.length - 1) * 2
  const fixtures = await fixturesOf(league, count)
  const names = [...new Set(fixtures.flatMap(({ home, away }) => [home, away]))].map((name) => ({ names: [name] }))
  const { pairs, unmatchedLeft, unmatchedRight } = pairClubs(clubs, names)
  const idOf = new Map(pairs.map(({ left, right }) => [right.names[0], left.id]))
  const rounds = Array.from({ length: count }, (_, index) =>
    fixtures.filter(({ round }) => round === index + 1).map(({ home, away }) => `${idOf.get(home)}-${idOf.get(away)}`).sort(),
  )
  const problems = [
    ...unmatchedLeft.map((club) => `no fixtures for ${club.names[0]}`),
    ...unmatchedRight.map((club) => `unknown club ${club.names[0]}`),
    ...problemsOf(rounds, clubs),
  ]
  if (problems.length) {
    failed = true
    console.log(`${league.id}: NOT written`, problems.slice(0, 12), pairs.map(({ left, right }) => `${left.names[0]}=${right.names[0]}`).join(' | '))
    continue
  }
  writeFileSync(`src/data/matchdays/${league.id}.json`, `${JSON.stringify({ season, rounds })}\n`)
  console.log(`${league.id}: ${rounds.length} matchdays, ${rounds.flat().length} pairings`)
}
process.exitCode = failed ? 1 : 0
