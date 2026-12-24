import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'next-themes'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderRoute } from '@/test/renderWithProviders'

import SettingsPage from './Settings'

// jsdom has no matchMedia; this device prefers light.
vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {} }))

const renderSettings = () =>
  renderRoute(
    <ThemeProvider attribute="class" defaultTheme="system">
      <SettingsPage />
    </ThemeProvider>,
    { path: '/settings', url: '/settings' },
  )

describe('Settings', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.density
  })

  it('follows the device until a mode is chosen', async () => {
    renderSettings()
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement).toHaveClass('light')
    await userEvent.click(screen.getByRole('button', { name: 'Dunkel' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('switches to the compact view and remembers it', async () => {
    renderSettings()
    await userEvent.click(screen.getByRole('button', { name: 'Kompakt' }))
    expect(document.documentElement.dataset.density).toBe('compact')
    expect(localStorage.getItem('fg-density')).toBe('compact')
    expect(screen.getByRole('button', { name: 'Kompakt' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('loads the English texts when they are chosen, themes included', async () => {
    renderSettings()
    expect(within(screen.getByRole('radiogroup')).getByText('Tiefes Grün und Gold')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'English' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument())
    expect(screen.getByText('Deep green and gold')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })
})
