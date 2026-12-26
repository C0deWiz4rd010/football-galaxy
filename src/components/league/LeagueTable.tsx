import { Fragment, memo, useMemo, useRef, useState } from 'react'

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Cell,
  type ColumnDef,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Star } from 'lucide-react'
import { Link } from 'react-router-dom'

import { ClubMatches } from '@/components/league/ClubMatches'
import { AssetImage } from '@/components/shared/AssetImage'
import { EmptyState } from '@/components/shared/EmptyState'
import { signed, zoneBar } from '@/components/league/tableStyles'
import { FavoriteStar } from '@/components/shared/FavoriteStar'
import { FormDots } from '@/components/shared/FormDots'
import { Segmented } from '@/components/shared/Segmented'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLocale } from '@/contexts/LocaleContext'
import { useFavorites } from '@/hooks/useFavorites'
import { useFlip } from '@/hooks/useFlip'
import { DESKTOP_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { useUrlState } from '@/hooks/useUrlState'
import { getCrestSources } from '@/lib/assetSources'
import type { MessageKey } from '@/i18n/de'
import type { LiveTable } from '@/lib/liveTable'
import { availableScopes, scopedStandings, TABLE_SCOPES, type TableScope } from '@/lib/tableScopes'
import { tableZones, type Zone, zonesIn } from '@/lib/tableZones'
import { cn } from '@/lib/utils'
import { createTeamCrest } from '@/lib/visualAssets'
import type { Match, Standing } from '@/services/types'

const zoneLegend: Record<Zone, MessageKey> = {
  ucl: 'championsLeagueLegend',
  'ucl-q': 'championsLeagueQualifierLegend',
  uel: 'europaLeagueLegend',
  uecl: 'conferenceLeagueLegend',
  playoff: 'relegationPlayoffLegend',
  rel: 'relegationLegend',
}

function Crest({ standing, size }: { standing: Standing; size: number }) {
  return (
    <AssetImage
      src={standing.team.crest}
      fallbackSrc={[
        ...getCrestSources(standing.team),
        createTeamCrest(standing.team.shortName, standing.team.primaryColor, standing.team.secondaryColor, standing.position),
      ]}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-xs object-contain"
      style={{ width: size, height: size }}
      loading="lazy"
    />
  )
}

function FollowStar({ standing, className }: { standing: Standing; className?: string }) {
  const { id, name, crest } = standing.team
  return <FavoriteStar kind="team" entry={{ id, leagueId: standing.leagueId, name, image: crest }} className={className} />
}

const teamHref = (standing: Standing) => `/${standing.leagueId}/team/${standing.team.id}`

/** Points, starred when the league took some away (explained below the table). */
function Points({ standing }: { standing: Standing }) {
  return (
    <>
      {standing.points}
      {standing.deduction ? <sup className="text-danger-fg">*</sup> : null}
    </>
  )
}

/** Places gained or lost against the official table. */
export function Movement({ places }: { places: number | undefined }) {
  const { t } = useLocale()
  if (!places) return null
  const count = Math.abs(places)
  const Icon = places > 0 ? ArrowUp : ArrowDown
  return (
    <span className={cn('inline-flex items-center text-2xs font-semibold tabular-nums', places > 0 ? 'text-success-fg' : 'text-danger-fg')}>
      <Icon className="size-3" aria-hidden />
      <span aria-hidden>{count}</span>
      <span className="sr-only">{t(places > 0 ? 'placesGained' : 'placesLost', { count })}</span>
    </span>
  )
}

function PlayingDot() {
  const { t } = useLocale()
  return <span role="img" aria-label={t('playingNow')} title={t('playingNow')} className="size-2 shrink-0 animate-pulse rounded-full bg-live motion-reduce:animate-none" />
}

/**
 * Phone row: one tappable link per club with its star beside it, zone bar,
 * points prominent. With `matches` the row opens the club's matches instead.
 */
const MobileRow = memo(function MobileRow({ standing, zone, favorite, marked, movement, playing, matches }: { standing: Standing; zone?: Zone; favorite: boolean; marked?: boolean; movement?: number; playing?: boolean; matches?: Match[] }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const panelId = `club-matches-${standing.team.id}`
  const rowClass = 'flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-md py-2 pl-2.5 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  const content = (
    <>
        <span className="flex w-5 shrink-0 flex-col items-center font-mono text-sm tabular-nums text-muted-foreground">
          {standing.position}
          <Movement places={movement} />
        </span>
        <Crest standing={standing} size={24} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{standing.team.name}</span>
            {playing ? <PlayingDot /> : null}
          </span>
          <span className="mt-0.5 flex items-center gap-2 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            <span>
              {t('playedShort')} {standing.played}
            </span>
            <span aria-hidden>·</span>
            <span>
              {t('gdShort')} {signed(standing.goalDifference)}
            </span>
            {/* Narrow phones have room for the last three results only. */}
            {standing.form.length ? <FormDots form={standing.form} className="ml-auto max-[429px]:[&>*:nth-last-child(n+4)]:hidden" /> : null}
          </span>
        </span>
        <span className="w-8 shrink-0 text-right font-mono text-lg font-bold tabular-nums">
          <Points standing={standing} />
        </span>
        {matches ? <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} /> : null}
    </>
  )
  return (
    <li data-flip={standing.team.id} className={cn('rounded-md', favorite && 'bg-warning/5', marked && 'bg-primary/12')}>
      <div className="relative flex items-center">
        {zone ? <span aria-hidden className={cn('absolute inset-y-2 left-0 w-1 rounded-full', zoneBar[zone])} /> : null}
        {matches ? (
          <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(!open)} className={rowClass}>
            {content}
          </button>
        ) : (
          <Link to={teamHref(standing)} className={rowClass}>
            {content}
          </Link>
        )}
        <FollowStar standing={standing} className="-mr-2" />
      </div>
      {open && matches ? <ClubMatches id={panelId} team={standing.team} matches={matches} className="px-2 pb-3" /> : null}
    </li>
  )
})

/**
 * Calls the cell instead of mounting it as a component (`flexRender`): the
 * columns change with every live update, which would remount links and stars
 * and drop the keyboard focus.
 */
function renderCell(cell: Cell<Standing, unknown>) {
  const template = cell.column.columnDef.cell
  return typeof template === 'function' ? template(cell.getContext()) : template
}

/**
 * Columns that need room: md keeps the essentials, and from xl to 2xl the cards
 * beside the table take the width of the goals.
 */
const WIDE = 'hidden lg:table-cell'
const columnVisibility: Record<string, string> = { won: WIDE, drawn: WIDE, lost: WIDE, form: WIDE, goals: `${WIDE} xl:hidden 2xl:table-cell` }

/** Allowed values of `?sort=`. */
const SORTS = ['position', 'played', 'won', 'drawn', 'lost', 'goalDifference', 'points'].flatMap((id) => [`${id}.asc`, `${id}.desc`])

function DesktopTable({ standings, zones, live, marked, matches }: { standings: Standing[]; zones: Map<string, Zone>; live: LiveTable | null; marked?: ReadonlySet<string>; matches?: Match[] }) {
  const favorites = useFavorites()
  const { t } = useLocale()
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [sort, setSort] = useUrlState('sort', SORTS, '')
  const sorting = useMemo<SortingState>(() => {
    const [id, direction] = sort.split('.')
    return id ? [{ id, desc: direction === 'desc' }] : []
  }, [sort])
  const changeSorting = (update: Updater<SortingState>) => {
    const [next] = typeof update === 'function' ? update(sorting) : update
    setSort(next ? `${next.id}.${next.desc ? 'desc' : 'asc'}` : '')
  }

  const columns = useMemo<ColumnDef<Standing>[]>(
    () => [
      {
        accessorKey: 'position',
        header: t('posShort'),
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1">
            {row.original.position}
            <Movement places={live?.movement.get(row.original.team.id)} />
          </span>
        ),
      },
      {
        id: 'team',
        accessorFn: (row) => row.team.name,
        header: t('team'),
        enableSorting: false,
        cell: ({ row }) => (
          <Link
            to={teamHref(row.original)}
            className="flex min-w-0 items-center gap-2 font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            <Crest standing={row.original} size={24} />
            <span className="truncate">{row.original.team.name}</span>
            {live?.playing.has(row.original.team.id) ? <PlayingDot /> : null}
          </Link>
        ),
      },
      {
        id: 'follow',
        header: () => <span className="sr-only">{t('favorites')}</span>,
        enableSorting: false,
        // Above the link that covers the whole row; early enough to stay in view when the table scrolls sideways.
        cell: ({ row }) => <FollowStar standing={row.original} className="relative z-10" />,
      },
      { accessorKey: 'played', header: t('playedShort') },
      { accessorKey: 'won', header: t('winsShort') },
      { accessorKey: 'drawn', header: t('drawsShort') },
      { accessorKey: 'lost', header: t('lossesShort') },
      {
        id: 'goals',
        header: t('goalsColHeader'),
        enableSorting: false,
        cell: ({ row }) => `${row.original.goalsFor}:${row.original.goalsAgainst}`,
      },
      { accessorKey: 'goalDifference', header: t('gdShort'), cell: ({ getValue }) => signed(getValue<number>()) },
      {
        accessorKey: 'points',
        header: t('pointsShort'),
        sortDescFirst: true,
        cell: ({ row }) => <Points standing={row.original} />,
      },
      {
        id: 'form',
        header: t('formShort'),
        enableSorting: false,
        cell: ({ row }) => <FormDots form={row.original.form} leagueId={row.original.leagueId} className="xl:max-2xl:[&>*:nth-last-child(n+4)]:hidden" />,
      },
      ...(matches
        ? [
            {
              id: 'expand',
              header: () => <span className="sr-only">{t('clubMatches')}</span>,
              enableSorting: false,
              cell: ({ row }) => {
                const { id, name } = row.original.team
                const isOpen = open.has(id)
                return (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? `club-matches-${id}` : undefined}
                    aria-label={t('showClubMatches', { club: name })}
                    onClick={() =>
                      setOpen((current) => {
                        const next = new Set(current)
                        if (!next.delete(id)) next.add(id)
                        return next
                      })
                    }
                    className="relative z-10 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronDown aria-hidden className={cn('size-4 transition-transform', isOpen && 'rotate-180')} />
                  </button>
                )
              },
            } satisfies ColumnDef<Standing>,
          ]
        : []),
    ],
    [live, matches, open, t],
  )

  const table = useReactTable({
    data: standings,
    columns,
    getRowId: (row) => row.team.id,
    state: { sorting },
    onSortingChange: changeSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  useFlip(bodyRef, table.getRowModel().rows.map((row) => row.id).join())

  return (
    <div className="overflow-x-auto rounded-lg border border-border/50">
      <Table>
        <caption className="sr-only">{t('fullStandings')}</caption>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="bg-muted/40 hover:bg-muted/40">
              {headerGroup.headers.map((header) => {
                const sorted = header.column.getIsSorted()
                const canSort = header.column.getCanSort()
                const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                return (
                  <TableHead
                    key={header.id}
                    scope="col"
                    aria-sort={canSort ? (sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none') : undefined}
                    className={cn('h-10 px-1.5 text-xs first:pl-3 last:pr-3', columnVisibility[header.column.id])}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="-mx-1 inline-flex min-h-8 items-center gap-1 rounded-xs px-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {/* The hint on unsorted columns costs width that the points need. */}
                        <SortIcon className={cn('h-3 w-3', !sorted && 'hidden opacity-40 2xl:block')} aria-hidden />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody ref={bodyRef}>
          {table.getRowModel().rows.map((row) => {
            const zone = zones.get(row.original.team.id)
            return (
              <Fragment key={row.id}>
              <TableRow
                data-flip={row.id}
                className={cn(
                  'relative border-b border-border/50 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring',
                  favorites.isTeamFavorite(row.original.team.id) && 'bg-warning/5',
                  marked?.has(row.original.team.id) && 'bg-primary/12',
                )}
              >
                {row.getVisibleCells().map((cell, index) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      'px-1.5 py-2.5 compact:py-1 tabular-nums first:pl-3 last:pr-3',
                      columnVisibility[cell.column.id],
                      cell.column.id === 'points' && 'font-bold',
                      cell.column.id === 'team' && cn('max-w-[12rem] xl:max-w-[11rem] 2xl:max-w-[14rem]', matches && 'max-lg:max-w-[9.5rem]'),
                      (cell.column.id === 'follow' || cell.column.id === 'expand') && 'w-11 px-0 py-0 last:pr-0',
                      index === 0 && 'relative',
                    )}
                  >
                    {index === 0 && zone ? <span aria-hidden className={cn('absolute inset-y-1 left-0 w-[3px] rounded-full', zoneBar[zone])} /> : null}
                    {renderCell(cell)}
                  </TableCell>
                ))}
              </TableRow>
              {matches && open.has(row.id) ? (
                <TableRow className="border-b border-border/50 hover:bg-transparent">
                  <TableCell colSpan={row.getVisibleCells().length} className="p-0">
                    <ClubMatches id={`club-matches-${row.id}`} team={row.original.team} matches={matches} className="px-3 py-3" />
                  </TableCell>
                </TableRow>
              ) : null}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * League standings. Desktop renders a sortable table whose rows are real
 * links; phones get a compact list. Only the variant for the current viewport
 * is mounted.
 */
export type TableView = 'live' | 'official'

interface LeagueTableProps {
  /** The rows to show, already matching `view`. */
  standings: Standing[]
  /** Set while the live table is shown. */
  live?: LiveTable | null
  /** Present when there is a live table to switch to. */
  view?: TableView
  onViewChange?: (view: TableView) => void
  mismatches?: Standing[]
  /** Clubs to point out, e.g. the two of a match. */
  marked?: ReadonlySet<string>
  /** The season's matches: rows open to show a club's matches, and the table can be split (home, away …). */
  matches?: Match[]
}

const scopeLabel: Record<TableScope, MessageKey> = {
  total: 'scopeTotal',
  home: 'scopeHome',
  away: 'scopeAway',
  last5: 'scopeLastFive',
  first: 'scopeFirstHalf',
  second: 'scopeSecondHalf',
}

export function LeagueTable({ standings: season, live: liveTable = null, view: seasonView, onViewChange, mismatches = [], marked, matches }: LeagueTableProps) {
  const [wanted, setScope] = useUrlState<TableScope>('scope', TABLE_SCOPES, 'total')
  const scopes = useMemo(() => availableScopes(season, matches), [season, matches])
  const scope = scopes.includes(wanted) ? wanted : 'total'
  const standings = useMemo(() => (scope === 'total' || !matches ? season : scopedStandings(season, matches, scope)), [matches, scope, season])
  const live = scope === 'total' ? liveTable : null
  const view = scope === 'total' ? seasonView : undefined
  const listRef = useRef<HTMLOListElement>(null)
  useFlip(listRef, standings.map((row) => row.team.id).join())
  const favorites = useFavorites()
  const { t } = useLocale()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const zones = useMemo(() => (scope === 'total' ? tableZones(standings) : new Map<string, Zone>()), [scope, standings])
  const deductions = standings.filter((standing) => standing.deduction)

  return (
    <section className="stat-card" aria-labelledby="league-table-heading">
      <div className="mb-4 flex flex-col gap-2 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs uppercase tracking-eyebrow text-muted-foreground">{t('primaryLeagueView')}</p>
          <h2 id="league-table-heading" className="mt-1 text-lg font-semibold tracking-tight">
            {t('fullStandings')}
          </h2>
        </div>
        {view ? (
          <div role="group" aria-label={t('tableView')} className="inline-flex self-start rounded-full border border-border/60 p-1 xl:self-auto">
            {(['live', 'official'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => onViewChange?.(option)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  view === option ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option === 'live' ? <span aria-hidden className="size-2 rounded-full bg-live" /> : null}
                {t(option === 'live' ? 'tableLive' : 'tableOfficial')}
              </button>
            ))}
          </div>
        ) : (
          <span className="hidden max-w-xs text-xs text-muted-foreground xl:block">{t('standingsTableHint')}</span>
        )}
      </div>
      {scopes.length > 1 ? <Segmented label={t('tableScope')} value={scope} onChange={setScope} options={scopes.map((option) => [option, t(scopeLabel[option])])} className="mb-3" /> : null}
      {scope !== 'total' ? <p className="mb-3 text-xs text-muted-foreground">{t('scopeHint')}</p> : null}
      {live ? <p className="mb-3 text-xs text-muted-foreground">{t('tableLiveHint')}</p> : null}
      {mismatches.length ? (
        <p role="status" className="mb-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning-fg">
          {t('tableSyncing', { clubs: mismatches.slice(0, 4).map((row) => row.team.name).join(', ') + (mismatches.length > 4 ? ' …' : '') })}
        </p>
      ) : null}
      {standings.length === 0 ? (
        <EmptyState title={t('noStandingsAvailable')} description={t('standingsWillAppear')} className="min-h-0 border-0 p-0" />
      ) : (
        <>
          {isDesktop ? (
            <DesktopTable standings={standings} zones={zones} live={live} marked={marked} matches={matches} />
          ) : (
            <ol ref={listRef} className="-mx-1 divide-y divide-border/50" aria-label={t('fullStandings')}>
              {standings.map((standing) => (
                <MobileRow
                  key={standing.id}
                  standing={standing}
                  zone={zones.get(standing.team.id)}
                  favorite={favorites.isTeamFavorite(standing.team.id)}
                  marked={marked?.has(standing.team.id)}
                  movement={live?.movement.get(standing.team.id)}
                  playing={live?.playing.has(standing.team.id)}
                  matches={matches}
                />
              ))}
            </ol>
          )}
          <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-border/45 bg-background/35 p-3 text-xs text-muted-foreground sm:grid-cols-2 xl:grid-cols-4">
            <p className="sm:col-span-2 xl:col-span-4">
              <span className="font-semibold text-foreground/80">{t('tableLegend')}: </span>
              {t('tableAbbrevLegend')}
            </p>
            {zonesIn(zones).map((zone) => (
              <p key={zone} className="flex items-center gap-2">
                <span aria-hidden className={cn('h-4 w-1 shrink-0 rounded-full', zoneBar[zone])} />
                {t(zoneLegend[zone])}
              </p>
            ))}
            <p className="flex items-center gap-2">
              <Star className="h-3.5 w-3.5 fill-current text-warning-fg" aria-hidden />
              {t('favoriteLegend')}
            </p>
            <p className="flex items-center gap-2">
              <FormDots
                form={[
                  { result: 'W', opponent: '', score: '', date: '2026-05-01T12:00:00Z' },
                  { result: 'D', opponent: '', score: '', date: '2026-05-08T12:00:00Z' },
                  { result: 'L', opponent: '', score: '', date: '2026-05-15T12:00:00Z' },
                ]}
              />
              {t('formLegend')}
            </p>
            {zones.size ? <p className="sm:col-span-2 xl:col-span-4">{t('zonesProvisional')}</p> : null}
            {deductions.map((row) => (
              <p key={row.id} className="sm:col-span-2 xl:col-span-4">
                <span className="text-danger-fg">*</span> {t('pointsDeducted', { club: row.team.name, count: row.deduction! })}
              </p>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
