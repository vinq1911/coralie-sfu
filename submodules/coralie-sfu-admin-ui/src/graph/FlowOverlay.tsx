// Purpose: Traffic flow overlay rendering for D3 graph.
// If you are an AI agent: Traffic is provided by Admin API. UI must never compute traffic metrics.
//   Only render flows[] from Admin API. Use stable keys by flow.id for performance.

import { useEffect, useRef } from 'react';
import * as d3 from 'd3-selection';
import type { TrafficFlow, Edge } from './types';

interface FlowOverlayProps {
  flows: TrafficFlow[];
  edges: Edge[];
  nodePositions: Map<string, { x: number; y: number }>;
  onFlowClick?: (flow: TrafficFlow) => void;
  onFlowHover?: (edgeId: string | null) => void;
}

/**
 * Flow overlay component.
 * 
 * Renders traffic flows as animated strokes on the graph.
 * 
 * Traffic is an overlay provided by Admin API.
 * UI must never compute traffic metrics.
 * 
 * Visual encoding:
 * - Color by severity (ok=green, warn=yellow, critical=red)
 * - Stroke width proportional to bitrate (log scale, clamped)
 * - Direction: forward uses animated dash offset, bidirectional uses two strokes
 */
export function FlowOverlay({ flows, edges, nodePositions, onFlowClick, onFlowHover }: FlowOverlayProps) {
  const svgRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!svgRef.current || flows.length === 0) {
      return;
    }

    const g = d3.select(svgRef.current);
    g.attr('data-layer', 'flows');

    // Create edge lookup for flow positioning
    const edgeMap = new Map<string, Edge>();
    edges.forEach(edge => {
      edgeMap.set(edge.id, edge);
    });

    // Color mapping by severity (dark mode friendly)
    const severityColor: Record<string, string> = {
      ok: '#4ade80',      // green
      warn: '#fbbf24',    // yellow
      critical: '#ef4444', // red
    };

    // Calculate stroke width from bitrate (log scale, clamped to 2-8px)
    const getStrokeWidth = (bitrateBps: number): number => {
      // Log scale: log10(bitrate) mapped to 2-8px
      // Min bitrate: 1000 bps -> 2px
      // Max bitrate: 100000000 bps (100 Mbps) -> 8px
      const minBps = 1000;
      const maxBps = 100000000;
      const clampedBps = Math.max(minBps, Math.min(maxBps, bitrateBps));
      const logValue = Math.log10(clampedBps);
      const minLog = Math.log10(minBps);
      const maxLog = Math.log10(maxBps);
      const normalized = (logValue - minLog) / (maxLog - minLog);
      return 2 + normalized * 6; // 2-8px range
    };

    // Bind flows data
    const flowSelection = g.selectAll<SVGLineElement, TrafficFlow>('.flow-line')
      .data(flows, d => d.id); // Use flow.id as key for stability

    // Remove flows that no longer exist
    flowSelection.exit().remove();

    // Update existing flows
    flowSelection
      .attr('x1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.x || 0;
      })
      .attr('y1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.y || 0;
      })
      .attr('x2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.x || 0;
      })
      .attr('y2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.y || 0;
      })
      .attr('stroke', d => severityColor[d.severity] || '#9ca3af')
      .attr('stroke-width', d => getStrokeWidth(d.metrics.bitrate_bps))
      .attr('stroke-opacity', 0.7)
      .attr('stroke-dasharray', d => {
        // Dash pattern based on direction
        if (d.direction === 'bidirectional') {
          return '8,4,2,4'; // Alternating pattern
        }
        return '10,5'; // Forward direction
      })
      .attr('class', 'flow-line')
      .style('cursor', onFlowClick ? 'pointer' : 'default')
      .on('click', (event, d) => {
        event.stopPropagation();
        onFlowClick?.(d);
      })
      .on('mouseenter', (_event, d) => {
        // Highlight corresponding edge
        onFlowHover?.(d.edge_id);
      })
      .on('mouseleave', () => {
        onFlowHover?.(null);
      });

    // Add new flows
    flowSelection.enter()
      .append('line')
      .attr('class', 'flow-line')
      .attr('x1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.x || 0;
      })
      .attr('y1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.y || 0;
      })
      .attr('x2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.x || 0;
      })
      .attr('y2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.y || 0;
      })
      .attr('stroke', d => severityColor[d.severity] || '#9ca3af')
      .attr('stroke-width', d => getStrokeWidth(d.metrics.bitrate_bps))
      .attr('stroke-opacity', 0.7)
      .attr('stroke-dasharray', d => {
        if (d.direction === 'bidirectional') {
          return '8,4,2,4';
        }
        return '10,5';
      })
      .attr('data-flow-id', d => d.id)
      .attr('data-edge-id', d => d.edge_id)
      .style('cursor', onFlowClick ? 'pointer' : 'default')
      .on('click', (event, d) => {
        event.stopPropagation();
        onFlowClick?.(d);
      })
      .on('mouseenter', (_event, d) => {
        onFlowHover?.(d.edge_id);
      })
      .on('mouseleave', () => {
        onFlowHover?.(null);
      });

    // Handle bidirectional flows: add reverse stroke
    const bidirectionalFlows = flows.filter(f => f.direction === 'bidirectional');
    const reverseSelection = g.selectAll<SVGLineElement, TrafficFlow>('.flow-line-reverse')
      .data(bidirectionalFlows, d => d.id + '-reverse');

    reverseSelection.exit().remove();

    reverseSelection
      .attr('x1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.x || 0;
      })
      .attr('y1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.y || 0;
      })
      .attr('x2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.x || 0;
      })
      .attr('y2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.y || 0;
      })
      .attr('stroke', d => severityColor[d.severity] || '#9ca3af')
      .attr('stroke-width', d => getStrokeWidth(d.metrics.bitrate_bps))
      .attr('stroke-opacity', 0.5)
      .attr('stroke-dasharray', '10,5')
      .attr('data-flow-id', d => d.id + '-reverse')
      .attr('data-edge-id', d => d.edge_id)
      .attr('class', 'flow-line-reverse')
      .style('cursor', onFlowClick ? 'pointer' : 'default')
      .on('click', (event, d) => {
        event.stopPropagation();
        onFlowClick?.(d);
      })
      .on('mouseenter', (_event, d) => {
        onFlowHover?.(d.edge_id);
      })
      .on('mouseleave', () => {
        onFlowHover?.(null);
      });

    reverseSelection.enter()
      .append('line')
      .attr('class', 'flow-line-reverse')
      .attr('x1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.x || 0;
      })
      .attr('y1', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.to_node_id);
        return pos?.y || 0;
      })
      .attr('x2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.x || 0;
      })
      .attr('y2', d => {
        const edge = edgeMap.get(d.edge_id);
        if (!edge) return 0;
        const pos = nodePositions.get(edge.from_node_id);
        return pos?.y || 0;
      })
      .attr('stroke', d => severityColor[d.severity] || '#9ca3af')
      .attr('stroke-width', d => getStrokeWidth(d.metrics.bitrate_bps))
      .attr('stroke-opacity', 0.5)
      .attr('stroke-dasharray', '10,5')
      .attr('data-flow-id', d => d.id + '-reverse')
      .attr('data-edge-id', d => d.edge_id)
      .style('cursor', onFlowClick ? 'pointer' : 'default')
      .on('click', (event, d) => {
        event.stopPropagation();
        onFlowClick?.(d);
      })
      .on('mouseenter', (_event, d) => {
        onFlowHover?.(d.edge_id);
      })
      .on('mouseleave', () => {
        onFlowHover?.(null);
      });
  }, [flows, edges, nodePositions, onFlowClick, onFlowHover]);

  // Return nothing if no flows
  if (flows.length === 0) {
    return null;
  }

  return <g ref={svgRef} className="flow-overlay" data-layer="flows" />;
}
