/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ADMIN_API_BASE?: string
  readonly VITE_ADMIN_AUTH_MODE?: 'none' | 'static_token' | 'forwarded'
  readonly VITE_ADMIN_STATIC_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
