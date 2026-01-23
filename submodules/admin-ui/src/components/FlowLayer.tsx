// Package components provides flow overlay component.
// Purpose: Renders traffic flow overlay on graph (reserved for future implementation).
// If you are an AI agent: This component is a placeholder. Do not animate flows yet.

import type { TrafficFlow } from '../types/graph'

interface FlowLayerProps {
  flows: TrafficFlow[]
}

/**
 * FlowLayer renders traffic flow overlay.
 * For v0, this is a placeholder that renders nothing.
 * Future: Animate flows on edges based on TrafficFlow data.
 */
export function FlowLayer({ flows }: FlowLayerProps) {
  // Placeholder: render nothing if flows empty
  if (flows.length === 0) {
    return null
  }

  // Future: Render flow visualization here
  // - Animate flow along edges
  // - Show bitrate/jitter/loss as visual indicators
  // - Use severity colors (green/yellow/red)

  return null
}
