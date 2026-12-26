import { EntityPicker } from '@/components/compare/EntityPicker'
import { PlayerComparison } from '@/components/compare/PlayerComparison'
import { TeamComparison } from '@/components/compare/TeamComparison'
import { MAX_ENTRIES, useCompareEntries } from '@/components/compare/useCompareEntries'
import { PageWrapper } from '@/components/layout/PageWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { Segmented } from '@/components/shared/Segmented'
import { useLocale } from '@/contexts/LocaleContext'
import { useUrlState } from '@/hooks/useUrlState'

const MODES = ['players', 'teams'] as const

/** Up to four players or clubs side by side; the address holds the selection. */
export default function Compare() {
  const { t } = useLocale()
  const [mode, setMode] = useUrlState('mode', MODES, 'players')
  const { entries, add, remove } = useCompareEntries(mode)
  const isPlayers = mode === 'players'
  return (
    <PageWrapper>
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">{t('compareHeading')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('compareHint', { max: MAX_ENTRIES })}</p>
        </header>
        <div className="flex flex-wrap items-start gap-3">
          <Segmented label={t('compareMode')} value={mode} onChange={setMode} options={[['players', t('favoritePlayers')], ['teams', t('favoriteClubs')]]} />
          {entries.length < MAX_ENTRIES ? (
            <EntityPicker key={mode} kind={isPlayers ? 'player' : 'team'} taken={new Set(entries.map((entry) => entry.id))} onPick={add} />
          ) : (
            <p className="flex min-h-11 items-center text-sm text-muted-foreground">{t('compareFull', { max: MAX_ENTRIES })}</p>
          )}
        </div>
        {!entries.length ? (
          <EmptyState title={t(isPlayers ? 'compareNoPlayers' : 'compareNoTeams')} description={t('compareEmptyHint')} />
        ) : isPlayers ? (
          <PlayerComparison entries={entries} onRemove={remove} />
        ) : (
          <TeamComparison entries={entries} onRemove={remove} />
        )}
      </div>
    </PageWrapper>
  )
}
