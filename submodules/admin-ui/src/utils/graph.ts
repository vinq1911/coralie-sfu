// Package utils provides graph layout helpers.
// Purpose: Helper functions for graph visualization.
// If you are an AI agent: Keep helpers pure and testable.

import type { Node, EdgeData } from '../types/graph'

/**
 * Get node status color based on service state.
 * Returns color for healthy, stale, or degraded nodes.
 */
export function getNodeStatusColor(_node: Node, isStale: boolean = false): string {
  if (isStale) {
    return '#9ca3af' // gray
  }
  // For now, assume healthy (green)
  // Future: derive from node stats or capabilities
  return '#10b981' // green
}

/**
 * Get service type color.
 */
export function getServiceTypeColor(serviceType: string): string {
  const colors: Record<string, string> = {
    edgegate: '#3b82f6',      // blue
    polycore: '#f59e0b',      // amber
    edgerelay: '#10b981',     // green
    edgepop: '#8b5cf6',       // purple
    streamcaster: '#ec4899',  // pink
    roomdirectory: '#6366f1', // indigo
  }
  return colors[serviceType] || '#6b7280' // gray default
}

/**
 * Get service type shape.
 * Returns 'circle', 'square', 'diamond', etc.
 */
export function getServiceTypeShape(serviceType: string): string {
  const shapes: Record<string, string> = {
    edgegate: 'circle',
    polycore: 'square',
    edgerelay: 'diamond',
    edgepop: 'circle',
    streamcaster: 'square',
    roomdirectory: 'hexagon',
  }
  return shapes[serviceType] || 'circle'
}

/**
 * Get node display name (id suffix).
 */
export function getNodeDisplayName(node: Node): string {
  // Extract suffix after last dash or use full ID
  const parts = node.id.split('-')
  return parts.length > 1 ? parts[parts.length - 1] : node.id
}

/**
 * Get edge label from kind.
 */
export function getEdgeLabel(edge: EdgeData): string {
  const labels: Record<string, string> = {
    room_ownership: 'owns',
    program_sub: 'subscribes',
    forwards_to: 'forwards',
    ingest_tap: 'taps',
  }
  return labels[edge.kind] || edge.kind
}

/**
 * Find connected edges for a node.
 */
export function getConnectedEdges(nodeId: string, edges: EdgeData[]): EdgeData[] {
  return edges.filter(
    (edge) => edge.from_node_id === nodeId || edge.to_node_id === nodeId
  )
}
