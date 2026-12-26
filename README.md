# Football Galaxy

Football Galaxy is a polished football statistics dashboard for the top five European leagues
(Premier League, La Liga, Bundesliga, Serie A, Ligue 1), with standings, team and player pages,
live scores, comparison tools, a World Cup 2026 archive and a progressive Galaxy Map mode.

The app is **live-only**: every number comes from a real data source. There is no mock or
fallback data in the UI — when all sources fail, the page shows an honest error state with a
retry action.

## Features

- League dashboards with standings, per-league table zones (CL/EL/ECL, relegation play-off,
  relegation), form, top scorers/assists and matchweek results; home/away and form tables,
  a season replay and a table calculator that can be shared by link
- Match centre for every match: timeline, line-ups, statistics, effect on the table, `.ics` export
- Champions, Europa and Conference League: matches, league phase and knockout bracket
- Team pages (next match, squad, results, home/away record, comparison with last season, charts)
- Player pages (match log, form from the last five appearances with its formula, percentiles)
- Comparison of up to four players or clubs, across leagues, shareable by link
- Players and teams explorer, command-palette search
- Today page (`/`): every match of the day across all five leagues with day picker, live filter,
  scorers, goal highlight and the next match day on days without matches
- Favorites (`/favorites`): follow clubs, players and matches with the star; next match, last
  result, position and form per club
- Filters, sorting, tabs and matchday live in the URL, so views can be shared
- Live scores with a freshness badge ("Aktuell" / "Stand hh:mm" /
  stored copy when the provider is unreachable)
- World Cup 2026 archive: overview, matches, groups, bracket (incl. extra time / penalties),
  teams and match details
- Galaxy Map (`/galaxy`): progression mode over the five league regions; progress is stored in
  `localStorage` under `football-galaxy-map-progress`
- German and English UI, system/light/dark mode, compact view and colour palettes, installable (web manifest)

## Data sources

Every source is **free and needs no API key**, and all of them allow requests straight from the
browser. The app therefore works on any static host without a server.

| Source | Used for |
|---|---|
| ESPN | **Primary:** tables, matches, leaders, rosters, players, live scores, search, cups, World Cup 2026 |
| OpenLigaDB | Bundesliga table when ESPN fails; Bundesliga matchday numbers (build data) |
| TheSportsDB (public key `123`, part of the URL) | Stadium capacity and crests; matchday numbers of the other leagues (build data) |
| Wikimedia Commons, Wikidata, TheSportsDB | Player photos (addresses are build data) |

The app uses the ESPN host `site.web.api.espn.com`: `site.api.espn.com` has the same data but does
not let browsers on other sites read it. Three things the browser cannot get are part of the build,
in `src/data/`: the matchday of every pairing, the club colours and the addresses of the player photos. Run `npm run update:season`
once per season, when the new fixtures are out; until then rounds are labelled by their dates. Run `npm run update:photos` after each transfer window. A photo is only
taken when the ESPN id, or name and birthday, match; players without a free photo get an avatar with
their initials.
Coaches are left out on purpose: no free source is current.

The **World Cup 2026** ended on 2026-07-19 and runs in archive mode: the data is loaded once, stays
fresh for 24 h and is not polled.

Data fetching uses TanStack Query with a persisted cache (busted by the app version); external
responses are validated with Zod.

## Getting started

Requirements: **Node 22+** (used in CI) and npm.

```bash
npm ci
npm run dev
```

The app then runs on `http://localhost:5173/` with live data. No `.env` file is needed; the optional
variables are documented in [`.env.example`](.env.example).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server, asks the sources directly |
| `npm run dev:all` | Development server + dev proxy, to work on the proxy |
| `npm run proxy:dev` | Node dev proxy only |
| `npm run build` | Type check + production build to `dist/` |
| `npm run build:hostinger` | Hostinger package to `dist-hostinger/` (app + PHP proxy + `.htaccess`) |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc -b` |
| `npm test` / `npm run test:watch` | Vitest |
| `npm run test:coverage` | Vitest with coverage |
| `npm run test:proxy` | Proxy contract tests against the Node proxy |
| `npm run test:proxy:php` | Same contract tests against the PHP proxy (needs PHP) |
| `npm run verify:data` | Cross-checks ESPN with its own results, OpenLigaDB and TheSportsDB for all five leagues |
| `npm run update:season` | Rewrites `src/data/` for a new season (about 15 minutes, rate limit) |
| `npm run update:photos` | Rewrites `src/data/playerPhotos/` (about 5 minutes; with `-- --sportsdb` up to 2 hours, more photos) |

## Proxy (optional)

The app needs no proxy. One adds a cache shared by all visitors: fewer requests to the sources and
a stored copy when a source is down. There are two implementations of one
specification ([`proxy/SPEC.md`](proxy/SPEC.md)) with shared rules
([`proxy/rules.json`](proxy/rules.json): host allowlist, TTL per route, limits):

- **Node dev proxy** — [`proxy/live-proxy.mjs`](proxy/live-proxy.mjs)
  (in-memory cache, `npm run proxy:dev`)
- **PHP production proxy** — [`deploy/hostinger/api/live.php`](deploy/hostinger/api/live.php)
  (file cache, stale-on-error)

Both are covered by the contract tests in [`proxy/tests/`](proxy/tests/).

## Deployment

**Hostinger (primary).** `npm run build:hostinger` produces `dist-hostinger/` (static app,
`api/live.php`, `.htaccess` with SPA fallback, caching and security headers). Every release on
`develop` also attaches `football-galaxy-hostinger-vX.Y.Z.zip` to the GitHub release. Step-by-step
guide: [`docs/deploy-hostinger.md`](docs/deploy-hostinger.md).

**GitHub Pages.** The release workflow ([`.github/workflows/release.yml`](.github/workflows/release.yml))
also deploys to <https://c0dewiz4rd010.github.io/football-galaxy/>, which asks the sources directly.
The repository variable `VITE_LIVE_DATA_PROXY_URL` can point it at a deployed proxy whose
`ALLOWED_ORIGINS` includes the Pages origin.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, type check, tests, build and
the Node + PHP proxy contract tests.

## League IDs

`premier-league`, `la-liga`, `bundesliga`, `serie-a`, `ligue-1`

## Project structure

```text
src/
  app/          router, route meta table, providers, query client
  assets/       flags, league logos
  components/   layout, today, league, match, cup, team, player, compare, favorites, charts,
                settings, shared, ui
  contexts/     data source, favourites, locale, palette
  data/         matchdays, club colours (npm run update:season), player photos (npm run update:photos)
  features/     galaxy-map, world-cup
  hooks/        hooks incl. queries/ (TanStack Query hooks)
  i18n/         de.ts (source of truth), en.ts (loaded on demand), catalogs.ts, catalog test
  lib/          leagues, season, table zones, percentiles, ratings, data invariants, …
  pages/        page components incl. world-cup/
  services/     footballData.ts (cascade), espn/, openLigaDb/,
                thesportsdb/, worldCup/, net/ (fetch client), config/ (proxy URL)
  shared/       design tokens, fonts, shared UI
  test/         test setup, fixtures, real payloads
proxy/          Node dev proxy, SPEC.md, rules.json, contract tests
deploy/         Hostinger PHP proxy and config sample
scripts/        build-hostinger, test-proxy, update-season-data, update-player-photos, verify-live-data
public/         icons, manifest, Open Graph image
docs/           plans/, design-system.md, deploy-hostinger.md, memory.md, qa/, …
```

## Documentation

- Plans: [`docs/plans/README.md`](docs/plans/README.md) — active plan:
  [`21-matchday-upgrade.md`](docs/plans/21-matchday-upgrade.md)
- Design system: [`docs/design-system.md`](docs/design-system.md)
- Agent instructions: [`AGENTS.md`](AGENTS.md)
