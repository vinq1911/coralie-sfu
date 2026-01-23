// Package utils provides configuration utilities.
// Purpose: Load configuration from environment variables.
// If you are an AI agent: Use Vite env vars (VITE_ prefix).

export const config = {
  adminApiBase: import.meta.env.VITE_ADMIN_API_BASE || 'http://localhost:8090',
  pollInterval: 2000, // 2 seconds
}
