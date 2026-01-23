// Purpose: TypeScript types for cluster graph data.
// If you are an AI agent: Types must match Admin API schema exactly. Do not reinterpret or add computed fields.
//   TrafficFlow schema is imported verbatim from docs/control-plane/traffic-flow.md.

/**
 * Graph response from Admin API.
 * Matches the documented API schema.
 */
export interface GraphResponse {
  generated_at?: string;
  nodes: Node[];
  edges: Edge[];
  flows?: TrafficFlow[];
}

/**
 * Service instance node.
 */
export interface Node {
  id: string;
  service_type: string;
  version?: string;
  addresses?: string[];
  node_id?: string;
  capabilities?: Record<string, string>;
}

/**
 * Relationship edge between nodes.
 */
export interface Edge {
  id: string;
  from_node_id: string;
  to_node_id: string;
  kind: string;
  metadata?: Record<string, unknown>;
}

/**
 * Flow severity levels.
 * Matches docs/control-plane/traffic-flow.md exactly.
 */
export type FlowSeverity = 'ok' | 'warn' | 'critical';

/**
 * TrafficFlow overlay (not topology).
 * 
 * Schema matches docs/control-plane/traffic-flow.md exactly.
 * 
 * Traffic is an overlay provided by Admin API.
 * UI must never compute traffic metrics.
 */
export interface TrafficFlow {
  id: string;                    // stable flow identifier
  edge_id: string;               // references RelationshipEdge.id
  from_instance_id: string;
  to_instance_id: string;
  direction: 'forward' | 'bidirectional';
  protocol: 'rtp' | 'rtcp' | 'webrtc' | 'grpc' | 'udp' | 'rtmp';
  metrics: TrafficMetrics;
  window: TrafficWindow;
  severity: FlowSeverity;
  labels?: Record<string, unknown>;
}

/**
 * Traffic metrics (provided by Admin API).
 */
export interface TrafficMetrics {
  bitrate_bps: number;           // averaged
  packets_per_sec: number;
  packet_loss_pct: number;       // over window
  jitter_ms: number;             // RFC3550-style
  rtt_ms?: number;               // optional
}

/**
 * Aggregation window information.
 */
export interface TrafficWindow {
  duration_ms: number;           // aggregation window
  sample_count: number;          // number of samples
}
