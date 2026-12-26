/** Dev proxy, used by `npm run dev:all` (Vite's mode "proxy"); vite.config.ts uses the same value for the data preload. */
export const DEV_PROXY_URL = 'http://localhost:8787/api/live'

/** Trailing slashes trimmed, so `${base}?target=` matches what index.html preloads. */
export function normalizeProxyBase(url: string | undefined): string | undefined {
  const trimmed = url?.trim().replace(/\/$/, '')
  return trimmed || undefined
}
