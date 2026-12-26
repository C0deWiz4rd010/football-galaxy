/// <reference types="vite/client" />

declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Optional public URL of a live-data proxy, e.g. https://example.com/api/live.php */
  readonly VITE_LIVE_DATA_PROXY_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
