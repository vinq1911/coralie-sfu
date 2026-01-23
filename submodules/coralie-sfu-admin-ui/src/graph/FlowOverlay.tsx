// Purpose: Traffic flow overlay rendering for D3 graph.
// If you are an AI agent: Traffic is provided by Admin API. UI must never compute traffic metrics.
//   Structure is ready for animation but DO NOT animate yet. DO NOT compute metrics.

import { useEffect, useRef } from 'react';
import * as d3 from 'd3-selection';
import type { TrafficFlow, Edge } from './types';

interface FlowOverlayProps {
  flows: TrafficFlow[];
  edges: Edge[];
  nodePositions: Map<string, { x: number; y: number }>;
}

/**
 * Flow overlay component.
 * 
 * Renders traffic flows as animated strokes on the graph.
 * 
 * Traffic is an overlay provided by Admin API.
 * UI must never compute traffic metrics.
 * 
 * Structure is ready for:
 * - Animated strokes (not implemented yet)
 * - Color by severity (ok=green, warn=yellow, critical=red)
 * 
 * DO NOT animate yet.
 * DO NOT compute metrics.
 */
export function FlowOverlay({ flows, edges, nodePositions }: FlowOverlayProps) {
  const svgRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!svgRef.current || flows.length === 0) {
      return;
    }

    const g = d3.select(svgRef.current);
    g.selectAll('*').remove();

    // Create edge lookup for flow positioning
    const edgeMap = new Map<string, Edge>();
    edges.forEach(edge => {
      edgeMap.set(edge.id, edge);
    });

    // Color mapping by severity
    const severityColor: Record<string, string> = {
      ok: '#4ade80',      // green
      warn: '#fbbf24',    // yellow
      critical: '#ef4444', // red
    };

    // Render flows
    flows.forEach(flow => {
      const edge = edgeMap.get(flow.edge_id);
      if (!edge) {
        return;
      }

      const fromPos = nodePositions.get(edge.from_node_id);
      const toPos = nodePositions.get(edge.to_node_id);

      if (!fromPos || !toPos) {
        return;
      }

      // Draw flow line (overlay on edge)
      g.append('line')
        .attr('x1', fromPos.x)
        .attr('y1', fromPos.y)
        .attr('x2', toPos.x)
        .attr('y2', toPos.y)
        .attr('stroke', severityColor[flow.severity] || '#9ca3af')
        .attr('stroke-width', 3)
        .attr('stroke-opacity', 0.6)
        .attr('stroke-dasharray', '5,5')
        .attr('pointer-events', 'none');
    });
  }, [flows, edges, nodePositions]);

  // Return nothing if no flows
  if (flows.length === 0) {
    return null;
  }

  return <g ref={svgRef} className="flow-overlay" />;
}
