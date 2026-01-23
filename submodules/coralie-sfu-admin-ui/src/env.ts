// Purpose: Environment configuration for admin UI.
// If you are an AI agent: Never hardcode API URLs or tokens. Always use environment variables.
//   Auth mode must be pluggable; UI only attaches headers, never validates auth.

/**
 * Admin API base URL.
 * Default: http://localhost:8090
 */
export const ADMIN_API_BASE = import.meta.env.VITE_ADMIN_API_BASE || 'http://localhost:8090';

/**
 * Authentication mode.
 * Options: 'none' | 'static_token' | 'forwarded'
 * Default: 'none'
 */
export const ADMIN_AUTH_MODE: 'none' | 'static_token' | 'forwarded' = 
  (import.meta.env.VITE_ADMIN_AUTH_MODE as 'none' | 'static_token' | 'forwarded') || 'none';

/**
 * Static token for static_token auth mode.
 * Only used if ADMIN_AUTH_MODE === 'static_token'
 */
export const ADMIN_STATIC_TOKEN = import.meta.env.VITE_ADMIN_STATIC_TOKEN || '';
