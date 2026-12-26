#!/usr/bin/env node
/**
 * Writes src/data/playerPhotos/<league>.json: a free photo for every squad
 * player that has one. ESPN itself has a headshot for about 4 % of them. Run
 * after each transfer window:
 *
 *   node scripts/update-player-photos.mjs            about 10 minutes
 *   node scripts/update-player-photos.mjs --sportsdb plus TheSportsDB for
 *     players with appearances who are still without one (rate limit: about
 *     nine a minute; it can be stopped and continued)
 *
 * A photo must show the right person, so a name alone never counts:
 * 1. ESPN's headshot, when the squad list names one: "e";
 * 2. Wikimedia Commons through Wikidata, found by the ESPN player id or by
 *    birthday, name and occupation; the free lead image of the player's
 *    Wikipedia article when Wikidata has no image: "a/ab/File.jpg";
 * 3. TheSportsDB, by birthday and name: "s:cutout/abc.png".
 * src/lib/playerPhotos.ts turns these into addresses.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const LEAGUES = [
  { id: 'premier-league', espn: 'eng.1' },
  { id: 'la-liga', espn: 'esp.1' },
  { id: 'bundesliga', espn: 'ger.1' },
  { id: 'serie-a', espn: 'ita.1' },
  { id: 'ligue-1', espn: 'fra.1' },
]
const DIR = 'src/data/playerPhotos'
const ESPN = 'https://site.web.api.espn.com/apis'
const AGENT = { 'user-agent': 'FootballGalaxy/1.0 (build script)' }
const WIKIS = ['en', 'de', 'es', 'fr', 'it', 'pt', 'nl']

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const chunk = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size))

async function getJson(url, init, pause = 5_000, tries = 4) {
  const response = await fetch(url, { ...init, headers: { ...AGENT, ...init?.headers } })
  if (response.ok) return response.json()
  if (tries > 1 && (response.status === 429 || response.status >= 500)) {
    await wait(Math.max(pause, Number(response.headers.get('retry-after')) * 1_000 || 0))
    return getJson(url, init, pause, tries - 1)
  }
  throw new Error(`${response.status} for ${String(url).slice(0, 160)}`)
}

/** Runs `task` for all items, `size` at a time. */
async function pool(items, size, task) {
  const results = []
  let next = 0
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++
        results[index] = await task(items[index])
      }
    }),
  )
  return results
}

const LETTERS = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', þ: 'th' }
const tokens = (name) =>
  name.toLowerCase().replace(/[øłđðßæœıþ]/g, (letter) => LETTERS[letter]).normalize('NFD').replace(/\p{Diacritic}/gu, '').split(/[^a-z0-9]+/).filter((token) => token.length > 1)

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
const alike = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && distance(a, b) <= 2)

/** All words of the shorter name are in the longer one; spelling may differ slightly ("Charalambos", "Charalampos"). */
function sameName(left, right) {
  const [short, long] = [tokens(left), tokens(right)].sort((a, b) => a.length - b.length)
  return short.length > 0 && short.some((token) => long.includes(token)) && short.every((token) => long.some((other) => alike(token, other)))
}

async function loadPlayers() {
  const clubs = (
    await Promise.all(
      LEAGUES.map(async ({ id, espn }) => {
        const table = await getJson(`${ESPN}/v2/sports/soccer/${espn}/standings`)
        return table.children[0].standings.entries.map((entry) => ({ league: id, espn, club: entry.team.id }))
      }),
    )
  ).flat()
  const squads = await pool(clubs, 8, async ({ league, espn, club }) => {
    const roster = await getJson(`${ESPN}/site/v2/sports/soccer/${espn}/teams/${club}/roster`)
    return roster.athletes.map((athlete) => ({
      id: athlete.id,
      league,
      names: [...new Set([athlete.displayName, athlete.fullName].filter(Boolean))],
      born: athlete.dateOfBirth?.slice(0, 10),
      headshot: Boolean(athlete.headshot?.href),
      appearances: athlete.statistics?.splits?.categories?.flatMap(({ stats }) => stats).find(({ name }) => name === 'appearances')?.value ?? 0,
    }))
  })
  return squads.flat()
}

const sparql = async (query) =>
  (
    await getJson('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query }),
    })
  ).results.bindings

const fileOf = (binding) => binding && decodeURIComponent(binding.value.split('/Special:FilePath/')[1])
const entityOf = (binding) => binding.value.split('/').pop()

/** Finds the Wikidata entity of each player: `{ entity, file }` by ESPN id. */
async function findEntities(players) {
  const found = new Map()
  const byId = await pool(chunk(players, 800), 4, (part) =>
    sparql(`SELECT ?id ?p ?img WHERE { VALUES ?id { ${part.map(({ id }) => `"${id}"`).join(' ')} } ?p wdt:P3681 ?id . OPTIONAL { ?p wdt:P18 ?img } }`),
  )
  for (const row of byId.flat()) if (!found.get(row.id.value)?.file) found.set(row.id.value, { entity: entityOf(row.p), file: fileOf(row.img) })

  const rest = players.filter(({ id, born }) => born && !found.has(id))
  const people = new Map()
  const byBirthday = await pool(chunk([...new Set(rest.map(({ born }) => born))], 150), 4, (part) =>
    sparql(`SELECT ?p ?born ?img ?name WHERE { VALUES ?born { ${part.map((born) => `"${born}T00:00:00Z"^^xsd:dateTime`).join(' ')} }
      ?p wdt:P569 ?born ; wdt:P106 wd:Q937857 ; rdfs:label ?name . FILTER(LANG(?name) IN ("en", "mul", "de", "es", "fr", "it")) OPTIONAL { ?p wdt:P18 ?img } }`),
  )
  for (const row of byBirthday.flat()) {
    const key = `${row.born.value.slice(0, 10)} ${entityOf(row.p)}`
    const person = people.get(key) ?? { entity: entityOf(row.p), names: new Set(), file: undefined }
    person.names.add(row.name.value)
    person.file ??= fileOf(row.img)
    people.set(key, person)
  }
  const birthdays = Map.groupBy([...people], ([key]) => key.slice(0, 10))
  for (const { id, born, names } of rest) {
    const matches = (birthdays.get(born) ?? []).map(([, person]) => person).filter((person) => names.some((name) => [...person.names].some((other) => sameName(name, other))))
    // Two footballers with that name and birthday: better none than the wrong one.
    if (matches.length === 1) found.set(id, matches[0])
  }
  return found
}

/** One request after the other with a pause: Wikimedia limits anonymous callers. */
async function api(host, params) {
  await wait(1_500)
  return getJson(`https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`, undefined, 15_000, 8)
}
const isPhoto = (file) => /\.(jpe?g|png)$/i.test(file) && !/kit|logo|crest|flag|stadium|signature/i.test(file)

/** The free lead image of the player's Wikipedia article. */
async function addArticleImages(entries) {
  const missing = entries.filter(({ file }) => !file)
  const articles = new Map(WIKIS.map((wiki) => [wiki, new Map()]))
  const byEntity = new Map(missing.map((entry) => [entry.entity, entry]))
  const links = await pool(chunk([...byEntity.keys()], 500), 3, (part) =>
    sparql(`SELECT ?p ?wiki ?title WHERE { VALUES ?p { ${part.map((entity) => `wd:${entity}`).join(' ')} } VALUES ?wiki { ${WIKIS.map((wiki) => `<https://${wiki}.wikipedia.org/>`).join(' ')} }
      ?article schema:about ?p ; schema:isPartOf ?wiki ; schema:name ?title }`),
  )
  for (const row of links.flat()) articles.get(row.wiki.value.slice(8, 10)).set(row.title.value, byEntity.get(entityOf(row.p)))
  for (const wiki of WIKIS) {
    const open = [...articles.get(wiki)].filter(([, entry]) => !entry.file)
    for (const part of chunk(open, 50)) {
      const { query } = await api(`${wiki}.wikipedia.org`, { action: 'query', titles: part.map(([title]) => title).join('|'), prop: 'pageimages', piprop: 'name', pilicense: 'free', pilimit: '50' })
      for (const page of query?.pages ?? []) {
        const entry = articles.get(wiki).get(page.title)
        const file = page.pageimage?.replace(/_/g, ' ')
        if (entry && file && isPhoto(file)) entry.file = file
      }
    }
    console.log(`${wiki}: ${entries.filter(({ file }) => file).length} with an image`)
  }
}

/** Where Commons keeps a file: the folders come from the MD5 of its name. */
function commonsPath(file) {
  const name = file.replace(/ /g, '_')
  const hash = createHash('md5').update(name).digest('hex')
  return `${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(name)}`
}

const players = await loadPlayers()
console.log(`${players.length} players`)
mkdirSync(DIR, { recursive: true })
const fileFor = (league) => `${DIR}/${league}.json`
const previous = Object.assign({}, ...LEAGUES.map(({ id }) => (existsSync(fileFor(id)) ? JSON.parse(readFileSync(fileFor(id), 'utf8')) : {})))

const found = await findEntities(players.filter(({ headshot }) => !headshot))
const entries = [...found.values()]
for (const entry of entries) if (entry.file && !isPhoto(entry.file)) entry.file = undefined
console.log(`${entries.length} found in Wikidata, ${entries.filter(({ file }) => file).length} with an image`)
const photos = {}
function collect() {
  for (const { id, headshot } of players) {
    const file = found.get(id)?.file
    // What an earlier run found stays, so a stopped run can be continued.
    const photo = headshot ? 'e' : file ? commonsPath(file) : previous[id]
    if (photo) photos[id] = photo
  }
  save()
}

function save() {
  for (const { id } of LEAGUES) {
    const own = players.filter(({ league, id: player }) => league === id && photos[player]).map(({ id: player }) => [player, photos[player]])
    writeFileSync(fileFor(id), `${JSON.stringify(Object.fromEntries(own))}\n`)
  }
  const active = players.filter(({ appearances }) => appearances > 0)
  console.log(`${Object.keys(photos).length} of ${players.length} players have a photo, ${active.filter(({ id }) => photos[id]).length} of ${active.length} with appearances`)
}

collect()
await addArticleImages(entries)
collect()

if (process.argv.includes('--sportsdb')) {
  const open = players.filter(({ id, born, appearances }) => born && appearances > 0 && !photos[id]).sort((a, b) => b.appearances - a.appearances)
  for (const [index, { id, born, names }] of open.entries()) {
    const answer = await getJson(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${encodeURIComponent(names[0])}`, undefined, 65_000).catch(() => undefined)
    const match = (answer?.player ?? []).find((item) => item.strSport === 'Soccer' && item.dateBorn === born && sameName(names[0], item.strPlayer))
    const image = match?.strCutout || match?.strThumb
    if (image?.includes('/images/media/player/')) photos[id] = `s:${image.split('/images/media/player/')[1]}`
    if (index % 25 === 24) save()
    await wait(6_500)
  }
  save()
}
