/**
 * Contract tests for both proxy implementations (proxy/SPEC.md). Run through
 * `npm run test:proxy` (Node) or `npm run test:proxy -- --php` (PHP), which
 * start the proxy and set PROXY_URL. PROXY_TEST_NETWORK=1 adds a real
 * upstream round trip (cache miss, then hit).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const BASE = process.env.PROXY_URL ?? 'http://localhost:8787/api/live'
const ORIGIN = 'http://localhost:5173'
const rules = JSON.parse(readFileSync(new URL('../rules.json', import.meta.url), 'utf8'))

const call = (query, init = {}) => fetch(`${BASE}${query}`, init)
const target = (url) => `?target=${encodeURIComponent(url)}`

describe('live-data proxy contract', () => {
  it('answers the health check', async () => {
    const response = await call('?health=1')
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { status: 'ok' })
  })

  it('only allows GET', async () => {
    const response = await call('?health=1', { method: 'POST' })
    assert.equal(response.status, 405)
  })

  it('rejects foreign origins and echoes allowed ones', async () => {
    const foreign = await call('?health=1', { headers: { origin: 'https://evil.example' } })
    assert.equal(foreign.status, 403)

    const allowed = await call('?health=1', { headers: { origin: ORIGIN } })
    assert.equal(allowed.status, 200)
    assert.equal(allowed.headers.get('access-control-allow-origin'), ORIGIN)
    assert.match(allowed.headers.get('access-control-expose-headers') ?? '', /x-proxy-cache.*x-proxy-fetched-at/)
  })

  it('caches the live day for seconds and whole months for minutes', () => {
    const ttl = (path) => rules.ttl.find((rule) => rule.host === 'site.web.api.espn.com' && new RegExp(rule.path).test(path))?.seconds
    const base = '/apis/site/v2/sports/soccer/eng.1/scoreboard'
    assert.equal(ttl(`${base}?dates=20261226`), 10)
    assert.equal(ttl(`${base}?dates=202612&limit=500`), 600)
    assert.equal(ttl(base), 30)
    assert.equal(ttl('/apis/site/v2/sports/soccer/eng.1/summary?event=401879202'), 10)
  })

  it('keeps finished seasons for a day and a player\'s matches for minutes', () => {
    const ttl = (host, path) => rules.ttl.find((rule) => rule.host === host && new RegExp(rule.path).test(path))?.seconds
    const web = '/apis/v2/sports/soccer/ger.1/standings'
    assert.equal(ttl('site.web.api.espn.com', web), 60)
    assert.equal(ttl('site.web.api.espn.com', web + '?season=2025'), 86400)
    assert.equal(ttl('site.web.api.espn.com', '/apis/site/v2/sports/soccer/ger.1/teams/132/schedule?season=2025'), 86400)
    assert.equal(ttl('site.web.api.espn.com', '/apis/site/v2/sports/soccer/ger.1/teams/132/schedule?fixture=true'), 600)
    assert.equal(ttl('site.web.api.espn.com', '/apis/common/v3/sports/soccer/ger.1/athletes/1/gamelog'), 600)
    assert.equal(ttl('site.web.api.espn.com', '/apis/common/v3/sports/soccer/ger.1/athletes/1'), 21600)
    assert.equal(ttl('sports.core.api.espn.com', '/v2/sports/soccer/leagues/ger.1/events/1/competitions/1/competitors/132/roster/9'), 600)
  })

  it('validates the target', async () => {
    assert.equal((await call('?target=')).status, 400)
    assert.equal((await call(target('not a url'))).status, 400)
    assert.equal((await call(target('http://site.web.api.espn.com/x'))).status, 403)
    assert.equal((await call(target('https://example.com/x'))).status, 403)
    assert.equal((await call(target('https://site.web.api.espn.com:8443/x'))).status, 403)
    assert.equal((await call(target('https://user:pw@site.web.api.espn.com/x'))).status, 403)
    // Allowed host, but outside the paths the app uses.
    assert.equal((await call(target('https://site.web.api.espn.com/apis/other/endpoint'))).status, 403)
    // Dot segments must not lead out of the allowed prefix.
    assert.equal((await call(target('https://sports.core.api.espn.com/v2/sports/soccer/leagues/../../tennis'))).status, 403)
    assert.equal((await call(target('https://sports.core.api.espn.com/v2/sports/soccer/leagues/%2e%2e/%2e%2e/tennis'))).status, 403)
    assert.equal((await call(target('https://sports.core.api.espn.com/v2/sports/soccer/leagues/..%2f..%2ftennis'))).status, 403)
  })

  it('returns errors as short JSON without upstream details', async () => {
    const response = await call(target('https://example.com/x'))
    const body = await response.json()
    assert.deepEqual(Object.keys(body), ['error'])
  })

  it('caches upstream responses', { skip: process.env.PROXY_TEST_NETWORK !== '1' }, async () => {
    const url = target('https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard')
    const first = await call(url)
    assert.equal(first.status, 200)
    assert.ok(['miss', 'hit'].includes(first.headers.get('x-proxy-cache') ?? ''))
    const fetchedAt = Number(first.headers.get('x-proxy-fetched-at'))
    assert.ok(Math.abs(Date.now() - fetchedAt) < 86_400_000 && fetchedAt % 1 === 0, 'fetch time in milliseconds')
    await first.arrayBuffer()
    const second = await call(url)
    assert.equal(second.status, 200)
    assert.equal(second.headers.get('x-proxy-cache'), 'hit')
    assert.ok(Math.abs(Number(second.headers.get('x-proxy-fetched-at')) - fetchedAt) <= 1000, 'a hit keeps the original fetch time')
    assert.match(second.headers.get('cache-control') ?? '', /max-age=\d+/)
    assert.match(second.headers.get('content-encoding') ?? '', /^(br|gzip)$/)
  })

  // Last: it uses up this client's budget for the rest of the minute.
  it('rate-limits a client', async () => {
    let limited
    for (let index = 0; index <= rules.clientRateLimit.limit + 1 && !limited; index += 1) {
      const response = await call('?target=')
      if (response.status === 429) limited = response
    }
    assert.ok(limited, 'expected a 429')
    assert.match(limited.headers.get('retry-after') ?? '', /^\d+$/)
  })
})
