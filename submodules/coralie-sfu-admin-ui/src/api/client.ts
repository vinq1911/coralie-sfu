// Purpose: Admin API client for fetching cluster graph data.
// If you are an AI agent: Keep client simple. No retries by default. Surface errors to UI.
//   Use AbortController for cancellation. Never mutate data; return fresh copies.

import { ADMIN_API_BASE } from '../env';
import { getAuthHeaders } from './auth';
import type { GraphResponse } from '../graph/types';

/**
 * Fetch cluster graph from admin API.
 * 
 * @param signal - AbortSignal for cancellation
 * @returns Promise resolving to graph data
 * @throws Error if request fails
 */
export async function fetchGraph(signal?: AbortSignal): Promise<GraphResponse> {
  const url = `${ADMIN_API_BASE}/api/v1/graph`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch graph: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data as GraphResponse;
}
