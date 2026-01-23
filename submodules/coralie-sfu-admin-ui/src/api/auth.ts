// Purpose: Authentication header generation for admin API.
// If you are an AI agent: UI never stores credentials beyond memory. Auth logic lives in admin-api.
//   UI only attaches headers based on auth mode. Never validate auth in UI.

import { ADMIN_AUTH_MODE, ADMIN_STATIC_TOKEN } from '../env';

/**
 * Get authentication headers for API requests.
 * 
 * Behavior:
 * - 'none': Returns empty headers (no auth required)
 * - 'static_token': Returns Authorization Bearer header with token
 * - 'forwarded': Returns empty headers (assumes reverse proxy handles auth)
 * 
 * Note: Auth validation happens server-side in admin-api.
 * UI only attaches headers based on configured mode.
 */
export function getAuthHeaders(): HeadersInit {
  switch (ADMIN_AUTH_MODE) {
    case 'none':
      return {};
    
    case 'static_token':
      if (!ADMIN_STATIC_TOKEN) {
        console.warn('ADMIN_AUTH_MODE is static_token but ADMIN_STATIC_TOKEN is not set');
        return {};
      }
      return {
        'Authorization': `Bearer ${ADMIN_STATIC_TOKEN}`,
      };
    
    case 'forwarded':
      // No headers needed; reverse proxy forwards auth headers
      return {};
    
    default:
      console.warn(`Unknown auth mode: ${ADMIN_AUTH_MODE}`);
      return {};
  }
}
