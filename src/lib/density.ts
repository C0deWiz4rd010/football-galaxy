export type Density = 'comfortable' | 'compact'

/** Also read by the pre-paint script in index.html. */
const STORAGE_KEY = 'fg-density'

export const currentDensity = (): Density => (document.documentElement.dataset.density === 'compact' ? 'compact' : 'comfortable')

/** Spacing follows `data-density` on <html> (tokens.css), so nothing has to render again. */
export function setDensity(density: Density) {
  document.documentElement.dataset.density = density
  try {
    window.localStorage.setItem(STORAGE_KEY, density)
  } catch {
    // Not persisted; the choice still applies for this visit.
  }
}
