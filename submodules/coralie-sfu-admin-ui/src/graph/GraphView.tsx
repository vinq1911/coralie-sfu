// Purpose: D3 force-directed graph visualization component.
// If you are an AI agent: D3 owns SVG rendering, React owns data + lifecycle. No re-render loops.
//   Separate SVG layers: topology and flow overlay. Never compute traffic metrics.

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3-selection';
import * as d3Force from 'd3-force';
import * as d3Zoom from 'd3-zoom';
import type { Node, Edge, TrafficFlow } from './types';
import { createSimulation, type SimulationNode, type SimulationLink } from './layout';
import { FlowOverlay } from './FlowOverlay';

interface GraphViewProps {
  nodes: Node[];
  edges: Edge[];
  flows?: TrafficFlow[];
  onNodeClick: (node: Node) => void;
  onEdgeClick: (edge: Edge) => void;
  onFlowClick?: (flow: TrafficFlow) => void;
}

/**
 * Graph view component using D3 force-directed layout.
 * 
 * Architecture:
 * - D3 owns SVG rendering and force simulation
 * - React owns data and lifecycle
 * - Separate SVG layers: topology and flow overlay
 * 
 * Traffic is an overlay provided by Admin API.
 * UI must never compute traffic metrics.
 */
export function GraphView({ nodes, edges, flows = [], onNodeClick, onEdgeClick, onFlowClick }: GraphViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const simulationRef = useRef<d3Force.Simulation<SimulationNode, SimulationLink> | null>(null);
  const [nodePositions, setNodePositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) {
      return;
    }

    const svg = d3.select(svgRef.current);
    const width = containerRef.current?.clientWidth || 800;
    const height = containerRef.current?.clientHeight || 600;

    svg.attr('width', width).attr('height', height);

    // Clear previous content
    svg.selectAll('*').remove();

    // Create layers
    const topologyLayer = svg.append('g').attr('class', 'topology-layer');
    const flowLayer = svg.append('g').attr('class', 'flow-layer');

    // Create simulation
    const simulation = createSimulation(nodes, edges);
    simulationRef.current = simulation;

    // Update node positions
    simulation.on('tick', () => {
      const positions = new Map<string, { x: number; y: number }>();
      
      topologyLayer.selectAll<SVGLineElement, SimulationLink>('.link')
        .attr('x1', d => {
          const source = d.source as SimulationNode;
          positions.set(source.id, { x: source.x || 0, y: source.y || 0 });
          return source.x || 0;
        })
        .attr('y1', d => (d.source as SimulationNode).y || 0)
        .attr('x2', d => {
          const target = d.target as SimulationNode;
          positions.set(target.id, { x: target.x || 0, y: target.y || 0 });
          return target.x || 0;
        })
        .attr('y2', d => (d.target as SimulationNode).y || 0);

      topologyLayer.selectAll<SVGCircleElement, SimulationNode>('.node')
        .attr('cx', d => {
          positions.set(d.id, { x: d.x || 0, y: d.y || 0 });
          return d.x || 0;
        })
        .attr('cy', d => d.y || 0);

      topologyLayer.selectAll<SVGTextElement, SimulationNode>('.node-label')
        .attr('x', d => d.x || 0)
        .attr('y', d => (d.y || 0) + 20);

      setNodePositions(new Map(positions));
    });

    // Draw edges
    topologyLayer.selectAll<SVGLineElement, SimulationLink>('.link')
      .data(simulation.nodes().flatMap(node => {
        const nodeLinks = edges.filter(e => e.from_node_id === node.id);
        return nodeLinks.map(edge => ({
          id: edge.id,
          source: node,
          target: simulation.nodes().find(n => n.id === edge.to_node_id) || node,
          data: edge,
        }));
      }))
      .enter()
      .append('line')
      .attr('class', 'link')
      .attr('stroke', '#6b7280')
      .attr('stroke-width', 2)
      .on('click', (event, d) => {
        event.stopPropagation();
        onEdgeClick(d.data);
      })
      .on('mouseenter', function(_event, d) {
        d3.select(this).attr('stroke', '#3b82f6').attr('stroke-width', 3);
        // Highlight flow overlay for this edge
        const flowLayer = svg.select('.flow-layer');
        flowLayer.selectAll<SVGLineElement, unknown>('.flow-line, .flow-line-reverse')
          .filter(function() {
            const line = this as SVGLineElement;
            const edgeId = line.getAttribute('data-edge-id');
            return edgeId === d.data.id;
          })
          .attr('stroke-opacity', 0.9);
      })
      .on('mouseleave', function(_event, d) {
        d3.select(this).attr('stroke', '#6b7280').attr('stroke-width', 2);
        // Reset flow overlay opacity
        const flowLayer = svg.select('.flow-layer');
        flowLayer.selectAll<SVGLineElement, unknown>('.flow-line, .flow-line-reverse')
          .filter(function() {
            const line = this as SVGLineElement;
            const edgeId = line.getAttribute('data-edge-id');
            return edgeId === d.data.id;
          })
          .attr('stroke-opacity', function() {
            // Restore original opacity based on class
            const line = this as SVGLineElement;
            return line.classList.contains('flow-line-reverse') ? 0.5 : 0.7;
          });
      });

    // Draw nodes
    topologyLayer.selectAll<SVGCircleElement, SimulationNode>('.node')
      .data(simulation.nodes())
      .enter()
      .append('circle')
      .attr('class', 'node')
      .attr('r', 12)
      .attr('fill', d => {
        // Color by service type (simplified)
        const colors: Record<string, string> = {
          'polycore': '#3b82f6',
          'edgerelay': '#10b981',
          'edgegate': '#f59e0b',
          'edgepop': '#8b5cf6',
          'roomdirectory': '#ef4444',
        };
        return colors[d.data.service_type.toLowerCase()] || '#9ca3af';
      })
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick(d.data);
      })
      .on('mouseenter', function() {
        d3.select(this).attr('r', 16);
      })
      .on('mouseleave', function() {
        d3.select(this).attr('r', 12);
      });

    // Draw node labels
    topologyLayer.selectAll<SVGTextElement, SimulationNode>('.node-label')
      .data(simulation.nodes())
      .enter()
      .append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('fill', '#f9fafb')
      .attr('font-size', '12px')
      .text(d => d.id.split('-').pop() || d.id);

    // Setup zoom
    const zoom = d3Zoom.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        topologyLayer.attr('transform', event.transform.toString());
        flowLayer.attr('transform', event.transform.toString());
      });

    svg.call(zoom);

    // Cleanup
    return () => {
      simulation.stop();
      simulationRef.current = null;
    };
  }, [nodes, edges, onNodeClick, onEdgeClick]);


  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg ref={svgRef} style={{ width: '100%', height: '100%' }}>
        <g className="topology-layer" />
        <g className="flow-layer">
          {flows.length > 0 && nodePositions.size > 0 && (
            <FlowOverlay
              flows={flows}
              edges={edges}
              nodePositions={nodePositions}
              onFlowClick={onFlowClick}
            />
          )}
        </g>
      </svg>
    </div>
  );
}
