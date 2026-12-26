import { Suspense, useEffect, useMemo, useRef } from 'react'

import { useQueryClient } from '@tanstack/react-query'

import {
  Navigate,
  ScrollRestoration,
  Outlet,
  createBrowserRouter,
  useLocation,
} from 'react-router-dom'

import { Header } from '@/components/layout/Header'
import { MobileTabBar } from '@/components/layout/MobileTabBar'
import { OfflineBanner } from '@/components/layout/OfflineBanner'
import { ProxyHealthBanner } from '@/components/layout/ProxyHealthBanner'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { Sidebar } from '@/components/layout/Sidebar'
import { DetailSkeleton } from '@/components/shared/DetailSkeleton'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { Toaster } from '@/components/ui/toast'
import { useLocale } from '@/contexts/LocaleContext'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'
import { useLazyDialog } from '@/hooks/useLazyDialog'
import { cups } from '@/lib/competitions'
import { lazyWithReload } from '@/lib/lazyWithReload'

import { DocumentMeta } from './documentMeta'
import { routeMeta } from './routeMeta'
import { prefetchRoute, routeModules } from './routeModules'

const ComparePage = lazyWithReload(routeModules.compare)
const MatchDetailPage = lazyWithReload(routeModules.match)
const LeagueDashboardPage = lazyWithReload(routeModules.league)
const CupPage = lazyWithReload(routeModules.cup)
const FavoritesPage = lazyWithReload(routeModules.favorites)
const TodayPage = lazyWithReload(routeModules.today)
const PlayerDetailPage = lazyWithReload(routeModules.player)
const PlayersExplorerPage = lazyWithReload(routeModules.players)
const SettingsPage = lazyWithReload(routeModules.settings)
const TeamDetailPage = lazyWithReload(routeModules.team)
const TeamsExplorerPage = lazyWithReload(routeModules.teams)
const worldCupPage = (name: keyof Awaited<ReturnType<typeof routeModules.worldCup>>) =>
  lazyWithReload(() => routeModules.worldCup().then((m) => ({ default: m[name] })))
const WorldCupOverviewPage = worldCupPage('WorldCupOverviewPage')
const WorldCupMatchesPage = worldCupPage('WorldCupMatchesPage')
const WorldCupGroupsPage = worldCupPage('WorldCupGroupsPage')
const WorldCupBracketPage = worldCupPage('WorldCupBracketPage')
const WorldCupTeamsPage = worldCupPage('WorldCupTeamsPage')
const WorldCupMatchDetailPage = worldCupPage('WorldCupMatchDetailPage')
const WorldCupTeamDetailPage = worldCupPage('WorldCupTeamDetailPage')
const NotFoundPage = lazyWithReload(routeModules.notFound)
const GalaxyMapPageLazy = lazyWithReload(routeModules.galaxy)

// Overlays load on first open: none of them is needed for the first paint.
const CommandPalette = lazyWithReload(() => import('@/components/shared/CommandPalette'))
const HandbookDialog = lazyWithReload(() => import('@/components/shared/HandbookDialog'))
const MobileNavSheet = lazyWithReload(() => import('@/components/layout/MobileNavSheet'))

/** Warms route chunks and data when an internal link is hovered or focused. */
function usePrefetchOnIntent() {
  const queryClient = useQueryClient()
  useEffect(() => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '')
    const onIntent = (event: Event) => {
      const anchor = (event.target as Element | null)?.closest?.('a[href]')
      if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== window.location.origin) return
      const path = anchor.pathname.startsWith(base) ? anchor.pathname.slice(base.length) || '/' : anchor.pathname
      prefetchRoute(path, queryClient)
    }
    document.addEventListener('pointerover', onIntent, { passive: true })
    document.addEventListener('focusin', onIntent)
    return () => {
      document.removeEventListener('pointerover', onIntent)
      document.removeEventListener('focusin', onIntent)
    }
  }, [queryClient])
}

/** While the code of a page loads: the shape of the page where it is known, so nothing jumps. */
function LoadingGrid() {
  const [, league, kind] = useLocation().pathname.split('/')
  return league && league !== 'world-cup' && (kind === 'team' || kind === 'player') ? <PageWrapper><DetailSkeleton kind={kind} backTo={`/${league}`} /></PageWrapper> : <LoadingSpinner />
}

function AppLayout() {
  const search = useLazyDialog()
  const menu = useLazyDialog()
  const handbook = useLazyDialog()
  const location = useLocation()
  const { t } = useLocale()
  const meta = useMemo(() => routeMeta(location.pathname, t), [location.pathname, t])
  usePrefetchOnIntent()

  // After client-side navigation, move focus to the new page so keyboard and
  // screen-reader users start at its content (not on the link they left).
  const mainRef = useRef<HTMLElement>(null)
  const isFirstRoute = useRef(true)
  useEffect(() => {
    if (isFirstRoute.current) {
      isFirstRoute.current = false
      return
    }
    mainRef.current?.focus({ preventScroll: true })
  }, [location.pathname])

  useKeyboardShortcut(['k'], (event) => {
    if (event.metaKey || event.ctrlKey) {
      event.preventDefault()
      search.setOpen(!search.open)
    }
  })

  return (
    <DocumentMeta title={meta.title} description={meta.description}>
      <a
        href="#main"
        className="sr-only z-toast rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        {t('skipToContent')}
      </a>
      <Sidebar />
      <Header
        title={meta.title}
        subtitle={meta.subtitle}
        onSearch={() => search.setOpen(true)}
        onHandbook={() => handbook.setOpen(true)}
      />
      <main ref={mainRef} id="main" tabIndex={-1} className="outline-none mx-auto max-w-shell px-4 pb-[calc(var(--fg-tabbar-clearance)+1rem)] pt-5 md:ml-shell md:px-6 md:pb-12 lg:px-8">
        <OfflineBanner />
        <ErrorBoundary key={location.pathname} title={t('routeErrorTitle')}>
          <Suspense fallback={<LoadingGrid />}>
            {/* Keyed so each route fades in; no exit animation holding navigation back. */}
            <div key={location.pathname} className="fg-page">
              <Outlet />
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <MobileTabBar onSearch={() => search.setOpen(true)} onMenu={() => menu.setOpen(true)} menuOpen={menu.open} />
      <Suspense fallback={null}>
        {menu.mounted ? <MobileNavSheet open={menu.open} onOpenChange={menu.setOpen} onOpenHandbook={() => handbook.setOpen(true)} /> : null}
        {handbook.mounted ? <HandbookDialog open={handbook.open} onOpenChange={handbook.setOpen} /> : null}
        {search.mounted ? <CommandPalette open={search.open} onOpenChange={search.setOpen} /> : null}
      </Suspense>
      <ProxyHealthBanner />
      <Toaster />
      {/* Top of the page on new navigations, previous position on back/forward. */}
      <ScrollRestoration />
    </DocumentMeta>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <TodayPage />,
      },
      {
        path: 'compare',
        element: <ComparePage />,
      },
      {
        // The former live page is now a filter of the start page.
        path: 'live',
        element: <Navigate to="/?filter=live" replace />,
      },
      {
        path: 'favorites',
        element: <FavoritesPage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: 'players',
        element: <PlayersExplorerPage />,
      },
      {
        path: 'teams',
        element: <TeamsExplorerPage />,
      },
      {
        path: 'galaxy',
        element: <GalaxyMapPageLazy />,
      },
      {
        path: 'world-cup-2026',
        element: <WorldCupOverviewPage />,
      },
      {
        path: 'world-cup-2026/matches',
        element: <WorldCupMatchesPage />,
      },
      {
        path: 'world-cup-2026/groups',
        element: <WorldCupGroupsPage />,
      },
      {
        path: 'world-cup-2026/bracket',
        element: <WorldCupBracketPage />,
      },
      {
        path: 'world-cup-2026/teams',
        element: <WorldCupTeamsPage />,
      },
      {
        path: 'world-cup-2026/match/:matchId',
        element: <WorldCupMatchDetailPage />,
      },
      {
        path: 'world-cup-2026/team/:teamId',
        element: <WorldCupTeamDetailPage />,
      },
      ...cups.map(({ id }) => ({ path: id, element: <CupPage cupId={id} /> })),
      {
        path: ':leagueId',
        element: <LeagueDashboardPage />,
      },
      {
        path: ':leagueId/team/:teamId',
        element: <TeamDetailPage />,
      },
      {
        // The coach page is gone (no free source is current): old links lead to the club.
        path: ':leagueId/team/:teamId/coach',
        element: <Navigate to=".." relative="path" replace />,
      },
      {
        path: ':leagueId/match/:matchId',
        element: <MatchDetailPage />,
      },
      {
        path: ':leagueId/player/:playerId',
        element: <PlayerDetailPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
], {
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})
