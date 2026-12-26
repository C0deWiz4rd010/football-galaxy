#!/usr/bin/env node
/**
 * Cross-checks the app's data with free sources that need no key. Needs
 * Node 22.18+, which loads the app's TypeScript helpers directly.
 *
 *   node scripts/verify-live-data.mjs [--proxy http://localhost:8787/api/live] [--markdown]
 *
 * Per league:
 * - table arithmetic of ESPN;
 * - ESPN's table against one computed from ESPN's own match results, including
 *   the order (the app's tie-break rules);
 * - goal events against every final score;
 * - every match has a matchday in src/data/matchdays;
 * - an independent source: for the Bundesliga OpenLigaDB's table and all its
 *   results, for the others the top five of TheSportsDB (the free answer holds
 *   no more, and rows it has not updated yet are left out).
 * Exit code 1 when anything differs.
 */
import { readFileSync } from 'node:fs'

import { buildTable } from '../src/lib/buildTable.ts'
import { pairClubs } from '../src/lib/clubMatching.ts'

const args = process.argv.slice(2)
const proxyArg = args.indexOf('--proxy')
const PROXY = proxyArg >= 0 ? args[proxyArg + 1] : ''
const MARKDOWN = args.includes('--markdown')

const LEAGUES = [
  { id: 'premier-league', name: 'Premier League', espn: 'eng.1', sportsDb: 4328, teams: 20 },
  { id: 'la-liga', name: 'La Liga', espn: 'esp.1', sportsDb: 4335, teams: 20 },
  { id: 'bundesliga', name: 'Bundesliga', espn: 'ger.1', teams: 18 },
  { id: 'serie-a', name: 'Serie A', espn: 'ita.1', sportsDb: 4332, teams: 20 },
  { id: 'ligue-1', name: 'Ligue 1', espn: 'fra.1', sportsDb: 4334, teams: 18 },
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

async function getJson(target) {
  const response = await fetch(PROXY ? `${PROXY}?target=${encodeURIComponent(target)}` : target)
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

function sportsDbRows(payload) {
  return (payload?.table ?? []).map((row) => ({
    names: [row.strTeam],
    label: row.strTeam,
    position: Number(row.intRank),
    played: Number(row.intPlayed),
    goalsFor: Number(row.intGoalsFor),
    goalDifference: Number(row.intGoalDifference),
    points: Number(row.intPoints),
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

function checkMatchdays(league, season, matches) {
  const file = JSON.parse(readFileSync(new URL(`../src/data/matchdays/${league.id}.json`, import.meta.url), 'utf8'))
  if (file.season !== season) return [`matchdays are from ${file.season}: run npm run update:season`]
  const known = new Set(file.rounds.flat())
  return matches.filter((match) => !known.has(`${match.homeId}-${match.awayId}`)).map((match) => `${match.label}: no matchday`)
}

async function checkOpenLiga(espn, matches, season) {
  const [table, results] = await Promise.all([getJson(`https://api.openligadb.de/getbltable/bl1/${season}`), getJson(`https://api.openligadb.de/getmatchdata/bl1/${season}`)])
  const { issues, pairs } = compareTables(espn, openLigaRows(table), 'OpenLigaDB', ['played', 'points', 'goalDifference', 'goalsFor'])
  const espnId = new Map(pairs.map(({ left, right }) => [right.names[0], left.id]))
  const scores = new Map(
    results.filter((match) => match.matchIsFinished).map((match) => {
      const end = match.matchResults.find((result) => result.resultTypeID === 2)
      return [`${espnId.get(match.team1.teamName)}-${espnId.get(match.team2.teamName)}`, `${end?.pointsTeam1}:${end?.pointsTeam2}`]
    }),
  )
  const finished = matches.filter((match) => match.finished)
  for (const match of finished) {
    const other = scores.get(`${match.homeId}-${match.awayId}`)
    if (other !== `${match.homeScore}:${match.awayScore}`) issues.push(`${match.label}: ESPN ${match.homeScore}:${match.awayScore}, OpenLigaDB ${other ?? 'no result'}`)
  }
  return { fact: `${pairs.length} clubs and ${finished.length} results with OpenLigaDB`, issues }
}

async function checkSportsDb(league, espn, season) {
  const rows = sportsDbRows(await getJson(`https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=${league.sportsDb}&s=${season}-${season + 1}`))
  const { pairs, unmatchedRight } = pairClubs(espn, rows)
  const current = pairs.filter(({ left, right }) => left.played === right.played)
  return {
    fact: `${current.length} of ${rows.length} top clubs with TheSportsDB`,
    issues: [
      ...unmatchedRight.map((row) => `${row.label}: only in TheSportsDB`),
      ...current.flatMap(({ left, right }) =>
        ['points', 'goalDifference', 'goalsFor'].filter((key) => left[key] !== right[key]).map((key) => `${left.label}: ${key} ESPN ${left[key]}, TheSportsDB ${right[key]}`),
      ),
    ],
  }
}

async function checkLeague(league, season) {
  const site = `https://site.web.api.espn.com/apis`
  const [table, months] = await Promise.all([
    getJson(`${site}/v2/sports/soccer/${league.espn}/standings`),
    Promise.all(seasonMonths(season).map((month) => getJson(`${site}/site/v2/sports/soccer/${league.espn}/scoreboard?dates=${month}&limit=500`))),
  ])
  const espn = espnRows(table)
  const matches = months.flatMap((month) => month.events ?? []).map(espnMatch)
  const finished = matches.filter((match) => match.finished)
  const other = await (league.sportsDb ? checkSportsDb(league, espn, season) : checkOpenLiga(espn, matches, season)).catch((error) => ({
    fact: 'nothing',
    issues: [`not compared with a second source: ${error.message}`],
  }))
  return {
    league,
    facts: `${espn.length}/${league.teams} clubs, ${finished.length}/${matches.length} matches played, ${matches.filter((match) => match.timeTbd).length} without kick-off time; compared: ${other.fact}`,
    issues: [
      ...arithmetic(espn, league.teams).map((issue) => `ESPN: ${issue}`),
      ...checkComputed(league, espn, matches),
      ...finished.filter((match) => !match.eventsMatchScore).map((match) => `${match.label}: goal events do not add up to ${match.homeScore}:${match.awayScore}`),
      ...checkMatchdays(league, season, matches),
      ...other.issues,
    ],
  }
}

const season = seasonStartYear()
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
