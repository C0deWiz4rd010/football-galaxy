import { DEV_PROXY_URL, normalizeProxyBase } from './proxyUrl'

export interface LiveProxyConfig {
  baseUrl?: string
  isEnabled: boolean
}

/** Without a proxy the browser asks the sources itself; all of them are free, need no key and allow it. */
export function getLiveProxyConfig(): LiveProxyConfig {
  const baseUrl = normalizeProxyBase(
    import.meta.env.VITE_LIVE_DATA_PROXY_URL?.trim() ||
      (import.meta.env.MODE === 'proxy' ? DEV_PROXY_URL : ''),
  )

  return {
    baseUrl,
    isEnabled: Boolean(baseUrl),
  }
}

export function buildLiveRequestUrl(targetUrl: string) {
  const { baseUrl } = getLiveProxyConfig()

  if (!baseUrl) {
    return targetUrl
  }

  return `${baseUrl}?target=${encodeURIComponent(targetUrl)}`
}
