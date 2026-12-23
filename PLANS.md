# Football Galaxy — Planning Index

This file tracks active and completed plans for the project.

## Project Vision

Football Galaxy will become a polished football platform for standings, statistics, fixtures, teams, players, and possibly browser-game features later.

The project should grow step by step:

1. Start with a strong frontend foundation.
2. Add top 5 league standings.
3. Add richer statistics.
4. Add team detail pages.
5. Add fixtures and match details.
6. Add browser-game or interactive features.
7. Prepare selected projects/features for hosting.

## Active Plans

The active plan is [`docs/plans/21-matchday-upgrade.md`](docs/plans/21-matchday-upgrade.md); its `Fortschritt` section lists what is done and what is open. Plan 20's remaining steps outside the repo (Hostinger upload, Lighthouse on the live site) moved to its last phase.

| Plan | Status | Description |
|------|--------|-------------|
| [`docs/plans/21-matchday-upgrade.md`](docs/plans/21-matchday-upgrade.md) | active (phases 1–3 of 8 done, phase 4 started; [handoff](docs/handoff/2026-12-23-phase-4-match-center.md)) | Correct fixtures and zones, live freshness, today page, match centre, interactive table, European cups |
| [`docs/plans/20-data-correctness-and-release.md`](docs/plans/20-data-correctness-and-release.md) | completed (2026-10-23) | Data correctness, API efficiency, Node + PHP proxy, Hostinger deploy, performance, i18n, SEO, tests, docs (successor of plan 19) |

## Completed Plans

Plans 00–19 are completed or superseded (plan 19's open phases moved to plan 20). See the full chronological index in
[`docs/plans/README.md`](docs/plans/README.md).

## Planning Rules

Every meaningful feature should have a plan before implementation.

A good plan should answer:

- What are we building?
- Why are we building it?
- Which files will be created or changed?
- Which API or data source will be used?
- How will the data flow through the app?
- What can go wrong?
- How will we test it?
- What does “done” mean?

## Milestone 1 Target

Create a beautiful, responsive football standings dashboard for:

- Premier League
- La Liga
- Bundesliga
- Serie A
- Ligue 1

Minimum UI requirements:

- League selector
- Standings table/card layout
- Team name and position
- Played matches
- Wins
- Draws
- Losses
- Goals for
- Goals against
- Goal difference
- Points
- Loading state
- Error state
- Empty state
- Mobile-friendly layout

## Technical Preferences

Default stack unless planning proves otherwise:

- React
- Vite
- TypeScript
- Tailwind CSS
- TanStack Query
- Zod

## Hosting Considerations

The app should remain easy to host.

Preferred path:

1. Static frontend build
2. Host on Hostinger or similar
3. Add backend/proxy only when needed

If an API requires secret keys that cannot be exposed in the browser, document the backend/proxy decision before implementation.
