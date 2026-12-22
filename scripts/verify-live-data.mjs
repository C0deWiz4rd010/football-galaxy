#!/usr/bin/env node
/**
 * Cross-checks the app's data sources, read through the local dev proxy (run
 * `npm run proxy:dev` first; it holds the football-data.org key). Needs
 * Node 22.18+, which loads the app's TypeScript helpers directly.
 *
 *   node scripts/verify-live-data.mjs [--proxy http://localhost:8787/api/live] [--markdown]
 *
 * Per league:
 * - table arithmetic of ESPN and football-data.org, then both compared club by
 *   club (plus OpenLigaDB for the Bundesliga);
 * - ESPN's table against one computed from ESPN's own match results, including
 *   the order (the app's tie-break rules);
 * - goal events against every final score;
 * - results and matchday numbers of both sources, fixture by fixture.
 * Exit code 1 when anything differs.
 */
import { buildTable } from '../src/lib/buildTable.ts'
import { pairClubs } from '../src/lib/clubMatching.ts'

const args = process.argv.slice(2)
const proxyArg = args.indexOf('--proxy')
const PROXY = proxyArg >= 0 ? args[proxyArg + 1] : 'http://localhost:8787/api/live'
const MARKDOWN = args.includes('--markdown')

const LEAGUES = [
  { id: 'premier-league', name: 'Premier League', espn: 'eng.1', fd: 'PL', teams: 20 },
  { id: 'la-liga', name: 'La Liga', espn: 'esp.1', fd: 'PD', teams: 20 },
  { id: 'bundesliga', name: 'Bundesliga', espn: 'ger.1', fd: 'BL1', teams: 18 },
  { id: 'serie-a', name: 'Serie A', espn: 'ita.1', fd: 'SA', teams: 20 },
  { id: 'ligue-1', name: 'Ligue 1', espn: 'fra.1', fd: 'FL1', teams: 18 },
]

/** The app's season rule: a new season starts on 1 July. */
function seasonStartYear(now = new Date()) {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1
}

function seasonMonths(startYear) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = ((6 + index) % 12) + 1
    return `${month >= 7 ? startYear : startYear + 1}${String(month).padStart(2, '0')}`
  })
}

async function viaProxy(target) {
  const response = await fetch(`${PROXY}?target=${encodeURIComponent(target)}`)
  if (!response.ok) throw new Error(`${response.status} for ${target}`)
  return response.json()
}

function espnRows(payload) {
  const entries = payload?.children?.[0]?.standings?.entries ?? []
  return entries.map((entry) => {
    const stat = (name) => entry.stats?.find((item) => item.name === name)?.value ?? 0
    return {
      id: entry.team?.id,
      names: [entry.team?.displayName, entry.team?.shortDisplayName].filter(Boolean),
      label: entry.team?.displayName ?? '?',
      position: stat('rank'),
      played: stat('gamesPlayed'),
      won: stat('wins'),
      drawn: stat('ties'),
      lost: stat('losses'),
      goalsFor: stat('pointsFor'),
      goalsAgainst: stat('pointsAgainst'),
      goalDifference: stat('pointDifferential'),
      points: stat('points'),
      deduction: Math.abs(stat('deductions')),
    }
  })
}

function fdRows(payload) {
  const table = (payload?.standings ?? []).find((block) => block.type === 'TOTAL')?.table ?? []
  return table.map((row) => ({
    id: row.team?.id,
    names: [row.team?.name, row.team?.shortName].filter(Boolean),
    label: row.team?.shortName ?? row.team?.name ?? '?',
    position: row.position,
    played: row.playedGames,
    won: row.won,
    drawn: row.draw,
    lost: row.lost,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    goalDifference: row.goalDifference,
    points: row.points,
  }))
}

function openLigaRows(payload) {
  return payload.map((row) => ({
    names: [row.teamName, row.shortName].filter(Boolean),
    label: row.teamName,
    played: row.matches,
    goalsFor: row.goals,
    goalDifference: row.goalDiff,
    points: row.points,
  }))
}

function espnMatch(event) {
  const competition = event.competitions?.[0] ?? {}
  const side = (which) => competition.competitors?.find((item) => item.homeAway === which) ?? {}
  const home = side('home')
  const away = side('away')
  const goalsOf = (id) => (competition.details ?? []).filter((detail) => detail.scoringPlay && detail.team?.id === id).length
  return {
    label: event.name,
    homeId: home.team?.id,
    awayId: away.team?.id,
    finished: competition.status?.type?.completed === true,
    timeTbd: competition.status?.type?.state === 'pre' && competition.timeValid === false,
    homeScore: Number(home.score),
    awayScore: Number(away.score),
    eventsMatchScore: goalsOf(home.team?.id) === Number(home.score) && goalsOf(away.team?.id) === Number(away.score),
  }
}

function arithmetic(rows, expectedTeams) {
  const issues = []
  if (rows.length !== expectedTeams) issues.push(`${rows.length} teams, expected ${expectedTeams}`)
  for (const row of rows) {
    if (row.points !== row.won * 3 + row.drawn - (row.deduction ?? 0)) issues.push(`${row.label}: points ${row.points} ≠ 3×${row.won}+${row.drawn}`)
    if (row.played !== row.won + row.drawn + row.lost) issues.push(`${row.label}: played ${row.played} ≠ W+D+L`)
    if (row.goalDifference !== row.goalsFor - row.goalsAgainst) issues.push(`${row.label}: goal difference ≠ GF−GA`)
  }
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0)
  if (sum('won') !== sum('lost')) issues.push(`wins ${sum('won')} ≠ losses ${sum('lost')}`)
  if (sum('goalsFor') !== sum('goalsAgainst')) issues.push(`goals for ${sum('goalsFor')} ≠ against ${sum('goalsAgainst')}`)
  return issues
}

function compareTables(espn, other, source, keys) {
  const { pairs, unmatchedLeft, unmatchedRight } = pairClubs(espn, other)
  const issues = [
    ...unmatchedLeft.map((row) => `${row.label}: missing in ${source}`),
    ...unmatchedRight.map((row) => `${row.label}: only in ${source}`),
  ]
  for (const { left, right } of pairs) {
    for (const key of keys) if (left[key] !== right[key]) issues.push(`${left.label}: ${key} ESPN ${left[key]}, ${source} ${right[key]}`)
  }
  return { issues, pairs }
}

function checkComputed(league, espn, matches) {
  const table = buildTable(league.id, espn.map((row) => row.id), matches.filter((match) => match.finished), {
    deductions: new Map(espn.map((row) => [row.id, row.deduction])),
  })
  const feed = new Map(espn.map((row) => [row.id, row]))
  return table.flatMap((row) => {
    const own = feed.get(row.teamId)
    return ['position', 'played', 'points', 'goalsFor', 'goalsAgainst']
      .filter((key) => own[key] !== row[key])
      .map((key) => `${own.label}: ${key} table ${own[key]}, from results ${row[key]}`)
  })
}

function checkFixtures(matches, fdMatches, clubPairs) {
  const espnId = new Map(clubPairs.map(({ left, right }) => [right.id, left.id]))
  const byPairing = new Map(fdMatches.map((match) => [`${espnId.get(match.homeTeam.id)}|${espnId.get(match.awayTeam.id)}`, match]))
  const issues = []
  let withMatchday = 0
  for (const match of matches) {
    const other = byPairing.get(`${match.homeId}|${match.awayId}`)
    if (!other) {
      issues.push(`${match.label}: not in football-data`)
      continue
    }
    if (other.matchday) withMatchday += 1
    const score = other.score?.fullTime
    if (match.finished && other.status === 'FINISHED' && (score?.home !== match.homeScore || score?.away !== match.awayScore)) {
      issues.push(`${match.label}: ESPN ${match.homeScore}:${match.awayScore}, football-data ${score?.home}:${score?.away}`)
    }
  }
  return { issues, withMatchday }
}

async function checkLeague(league, season) {
  const [espnPayload, fdPayload, fdMatches, openLiga, months] = await Promise.all([
    viaProxy(`https://site.web.api.espn.com/apis/v2/sports/soccer/${league.espn}/standings`),
    viaProxy(`https://api.football-data.org/v4/competitions/${league.fd}/standings?season=${season}`),
    viaProxy(`https://api.football-data.org/v4/competitions/${league.fd}/matches?season=${season}`),
    league.id === 'bundesliga' ? viaProxy(`https://api.openligadb.de/getbltable/bl1/${season}`) : null,
    Promise.all(
      seasonMonths(season).map((month) => viaProxy(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league.espn}/scoreboard?dates=${month}&limit=500`)),
    ),
  ])
  const espn = espnRows(espnPayload)
  const fd = fdRows(fdPayload)
  const matches = months.flatMap((month) => month.events ?? []).map(espnMatch)
  const finished = matches.filter((match) => match.finished)
  const fdTable = compareTables(espn, fd, 'football-data', ['played', 'points', 'goalDifference', 'goalsFor', 'position'])
  const fixtures = checkFixtures(matches, fdMatches.matches ?? [], fdTable.pairs)
  return {
    league,
    facts: `${fdTable.pairs.length}/${league.teams} clubs, ${finished.length}/${matches.length} matches played, ${fixtures.withMatchday} with matchday, ${matches.filter((match) => match.timeTbd).length} without kick-off time`,
    issues: [
      ...arithmetic(espn, league.teams).map((issue) => `ESPN: ${issue}`),
      ...arithmetic(fd, league.teams).map((issue) => `football-data: ${issue}`),
      ...fdTable.issues,
      ...(openLiga ? compareTables(espn, openLigaRows(openLiga), 'OpenLigaDB', ['played', 'points', 'goalDifference', 'goalsFor']).issues : []),
      ...checkComputed(league, espn, matches),
      ...finished.filter((match) => !match.eventsMatchScore).map((match) => `${match.label}: goal events do not add up to ${match.homeScore}:${match.awayScore}`),
      ...fixtures.issues,
    ],
  }
}

const season = seasonStartYear()
// football-data.org allows 10 calls per minute; five leagues need exactly 10.
const results = await Promise.all(
  LEAGUES.map((league) =>
    checkLeague(league, season).catch((error) => ({ league, facts: '–', issues: [`error: ${error instanceof Error ? error.message : String(error)}`] })),
  ),
)

if (MARKDOWN) {
  console.log('| League | Checked | Differences |\n|---|---|---|')
  for (const { league, facts, issues } of results) console.log(`| ${league.name} | ${facts} | ${issues.join('<br>') || 'none'} |`)
  console.log(`\nSeason ${season}/${String(season + 1).slice(2)}, checked ${new Date().toISOString()}.`)
} else {
  for (const { league, facts, issues } of results) {
    console.log(`\n== ${league.name} ==\n  ${facts}`)
    for (const issue of issues) console.log(`  ✗ ${issue}`)
    if (!issues.length) console.log('  ✓ no differences')
  }
}

process.exitCode = results.some((result) => result.issues.length) ? 1 : 0
