import { useState } from 'react'

import { useTheme } from 'next-themes'

import { ThemePicker } from '@/components/settings/ThemePicker'
import { PageSection } from '@/components/shared/PageSection'
import { themeModes } from '@/components/settings/themeModes'
import { useLocale } from '@/contexts/LocaleContext'
import { currentDensity, setDensity, type Density } from '@/lib/density'
import { cn } from '@/lib/utils'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { t, locale, setLocale } = useLocale()
  const [density, setDensityState] = useState<Density>(currentDensity)

  return (
    <div className="mx-auto w-full max-w-fg-narrow space-y-fg-7">
      <PageSection
        headingAs="h1"
        eyebrow="Football Galaxy"
        title={t('settings')}
        description={t('appearanceHint')}
      />

      <PageSection eyebrow={t('appearance')} title={t('colorTheme')}>
        <ThemePicker />

        <div className="surface-panel rounded-lg p-fg-4">
          <p className="mb-fg-3 text-2xs font-semibold uppercase tracking-eyebrow text-muted-foreground">
            {t('mode')}
          </p>
          <div className="grid grid-cols-3 gap-fg-2">
            {themeModes.map((item) => {
              const Icon = item.icon
              const active = theme === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(item.id)}
                  className={cn(
                    'interactive-card flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium',
                    active
                      ? 'border-primary/60 bg-primary/10 text-foreground'
                      : 'border-border/55 text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {t(item.labelKey)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="surface-panel rounded-lg p-fg-4">
          <p className="text-2xs font-semibold uppercase tracking-eyebrow text-muted-foreground">{t('density')}</p>
          <p className="mb-fg-3 mt-1 text-sm text-muted-foreground">{t('densityHint')}</p>
          <div className="grid grid-cols-2 gap-fg-2">
            {([['comfortable', 'densityComfortable'], ['compact', 'densityCompact']] as const).map(([id, labelKey]) => (
              <button
                key={id}
                type="button"
                aria-pressed={density === id}
                onClick={() => {
                  setDensity(id)
                  setDensityState(id)
                }}
                className={cn(
                  'interactive-card min-h-11 rounded-md border px-3 py-2.5 text-sm font-medium',
                  density === id ? 'border-primary/60 bg-primary/10 text-foreground' : 'border-border/55 text-muted-foreground hover:text-foreground',
                )}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
        </div>
      </PageSection>

      <PageSection eyebrow={t('languageRegion')} title={t('language')}>
        <div className="surface-panel rounded-lg p-fg-4">
          <div className="grid grid-cols-2 gap-fg-2">
            {[
              { id: 'de', label: 'Deutsch' },
              { id: 'en', label: 'English' },
            ].map((item) => {
              const active = locale === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLocale(item.id as 'de' | 'en')}
                  className={cn(
                    'interactive-card min-h-11 rounded-md border px-3 py-2.5 text-sm font-medium',
                    active
                      ? 'border-primary/60 bg-primary/10 text-foreground'
                      : 'border-border/55 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      </PageSection>

      <PageSection eyebrow={t('settingsAbout')} title={t('settingsVersion')}>
        <div className="surface-panel flex items-center justify-between rounded-lg p-fg-4">
          <p className="text-sm text-muted-foreground">Football Galaxy</p>
          <span className="rounded-sm border border-border/55 px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
            v{__APP_VERSION__}
          </span>
        </div>
      </PageSection>
    </div>
  )
}
