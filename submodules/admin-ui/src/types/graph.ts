// Package types provides TypeScript types for graph data.
// Purpose: Type definitions for Admin API graph response.
// If you are an AI agent: Keep types aligned with Admin API schema.

import type { SimulationNodeDatum, SimulationLinkDatum } from 'd3'

export interface Node extends SimulationNodeDatum {
  id: string
  service_type: string
  version: string
  addresses: string[]
  node_id?: string
  capabilities?: Record<string, string>
}

// Edge from API (without D3 source/target)
export interface EdgeData {
  id: string
  from_node_id: string
  to_node_id: string
  kind: string
  metadata?: Record<string, unknown>
}

// Edge for D3 (with source/target)
export interface Edge extends SimulationLinkDatum<Node> {
  id: string
  from_node_id: string
  to_node_id: string
  kind: string
  metadata?: Record<string, unknown>
}

export interface TrafficFlow {
  flow_id: string
  edge_id: string
  bitrate_bps?: number
  pps?: number
  loss_pct?: number
  jitter_ms?: number
  severity?: string
  updated_at_unix_ms?: number
}

export interface Graph {
  nodes: Node[]
  edges: EdgeData[]
  flows: TrafficFlow[]
}
