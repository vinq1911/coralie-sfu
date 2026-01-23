// Purpose: D3 force-directed graph visualization component.
// If you are an AI agent: D3 owns SVG rendering, React owns data + lifecycle. No re-render loops.
//   Separate SVG layers: topology and flow overlay. Never compute traffic metrics.
//   Layout stability: persist node positions across refreshes, update simulation in-place.

import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3-selection';
import * as d3Force from 'd3-force';
import * as d3Zoom from 'd3-zoom';
import type { Node, Edge, TrafficFlow } from './types';
import { type SimulationNode, type SimulationLink, seedPosition } from './layout';
import { FlowOverlay } from './FlowOverlay';

interface GraphViewProps {
  nodes: Node[];
  edges: Edge[];
  flows?: TrafficFlow[];
  onNodeClick: (node: Node) => void;
  onEdgeClick: (edge: Edge) => void;
  onFlowClick?: (flow: TrafficFlow) => void;
  onUnpinAll?: (callback: () => void) => void;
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
export function GraphView({ nodes, edges, flows = [], onNodeClick, onEdgeClick, onFlowClick, onUnpinAll }: GraphViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const simulationRef = useRef<d3Force.Simulation<SimulationNode, SimulationLink> | null>(null);
  const topologyLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const flowLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  
  // Persist node positions across renders (keyed by node.id)
  const persistedPositionsRef = useRef<Map<string, { x: number; y: number; vx?: number; vy?: number; fx?: number; fy?: number }>>(new Map());
  
  // Track pinned nodes (fx/fy set)
  const pinnedNodesRef = useRef<Set<string>>(new Set());
  
  const [nodePositions, setNodePositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [unpinAllTrigger, setUnpinAllTrigger] = useState(0);

  // Initialize or update simulation
  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) {
      return;
    }

    const svg = d3.select(svgRef.current);
    const width = containerRef.current?.clientWidth || 800;
    const height = containerRef.current?.clientHeight || 600;

    svg.attr('width', width).attr('height', height);

    // Create or reuse layers with stable data-layer attributes
    let topologyLayer = topologyLayerRef.current;
    let flowLayer = flowLayerRef.current;
    let nodesLayer: d3.Selection<SVGGElement, unknown, null, undefined> | null = null;
    let edgesLayer: d3.Selection<SVGGElement, unknown, null, undefined> | null = null;
    
    if (!topologyLayer) {
      svg.selectAll('*').remove();
      // Create layers in z-order: edges (bottom), flows (middle), nodes (top)
      edgesLayer = svg.append('g').attr('class', 'edges-layer').attr('data-layer', 'edges');
      flowLayer = svg.append('g').attr('class', 'flow-layer').attr('data-layer', 'flows');
      nodesLayer = svg.append('g').attr('class', 'nodes-layer').attr('data-layer', 'nodes');
      topologyLayerRef.current = topologyLayer = svg.append('g').attr('class', 'topology-layer');
      flowLayerRef.current = flowLayer;
    } else {
      // Reuse existing layers, ensure data-layer attributes exist
      edgesLayer = svg.select('g[data-layer="edges"]') as d3.Selection<SVGGElement, unknown, null, undefined>;
      flowLayer = svg.select('g[data-layer="flows"]') as d3.Selection<SVGGElement, unknown, null, undefined>;
      nodesLayer = svg.select('g[data-layer="nodes"]') as d3.Selection<SVGGElement, unknown, null, undefined>;
      
      // Create layers if they don't exist (for backward compatibility)
      if (edgesLayer.empty()) {
        edgesLayer = svg.insert('g', ':first-child').attr('class', 'edges-layer').attr('data-layer', 'edges');
      }
      if (flowLayer.empty()) {
        flowLayer = svg.insert('g', 'g[data-layer="edges"]').attr('class', 'flow-layer').attr('data-layer', 'flows');
      }
      if (nodesLayer.empty()) {
        nodesLayer = svg.append('g').attr('class', 'nodes-layer').attr('data-layer', 'nodes');
      }
    }

    // Get or create simulation
    let simulation = simulationRef.current;
    
    if (!simulation) {
      // Create new simulation
      // Calculate service_type cluster centers for seeding new nodes
      const serviceTypeCenters = new Map<string, { x: number; y: number; count: number }>();
      nodes.forEach(node => {
        const persisted = persistedPositionsRef.current.get(node.id);
        if (persisted && persisted.x !== undefined && persisted.y !== undefined) {
          const serviceType = node.service_type;
          const existing = serviceTypeCenters.get(serviceType) || { x: 0, y: 0, count: 0 };
          serviceTypeCenters.set(serviceType, {
            x: existing.x + persisted.x,
            y: existing.y + persisted.y,
            count: existing.count + 1,
          });
        }
      });
      // Normalize centers
      serviceTypeCenters.forEach((center) => {
        if (center.count > 0) {
          center.x /= center.count;
          center.y /= center.count;
        } else {
          center.x = 0;
          center.y = 0;
        }
      });

      const simulationNodes: SimulationNode[] = nodes.map(node => {
        const persisted = persistedPositionsRef.current.get(node.id);
        if (persisted && persisted.x !== undefined && persisted.y !== undefined) {
          // Reuse persisted position
          return {
            id: node.id,
            data: node,
            x: persisted.x,
            y: persisted.y,
            vx: persisted.vx ?? 0,
            vy: persisted.vy ?? 0,
            fx: persisted.fx ?? undefined,
            fy: persisted.fy ?? undefined,
          };
        } else {
          // Seed new node near service_type cluster
          const center = serviceTypeCenters.get(node.service_type) || { x: 0, y: 0, count: 0 };
          const initialPos = seedPosition(node.id, node.service_type, { x: center.x, y: center.y }, 50);
          return {
            id: node.id,
            data: node,
            x: initialPos.x,
            y: initialPos.y,
            vx: 0,
            vy: 0,
            fx: undefined,
            fy: undefined,
          };
        }
      });

      const simulationLinks: SimulationLink[] = edges.map(edge => ({
        id: edge.id,
        source: edge.from_node_id,
        target: edge.to_node_id,
        data: edge,
      }));

      simulation = d3Force.forceSimulation<SimulationNode>(simulationNodes)
        .force('link', d3Force.forceLink<SimulationNode, SimulationLink>(simulationLinks)
          .id(d => d.id)
          .distance(100))
        .force('charge', d3Force.forceManyBody().strength(-300))
        .force('center', d3Force.forceCenter(0, 0));

      simulationRef.current = simulation;
    } else {
      // Update existing simulation in-place
      const existingNodes = simulation.nodes();
      const existingNodeMap = new Map<string, SimulationNode>();
      existingNodes.forEach(n => existingNodeMap.set(n.id, n));

      // Calculate service_type cluster centers for seeding new nodes
      const serviceTypeCenters = new Map<string, { x: number; y: number; count: number }>();
      existingNodes.forEach(node => {
        if (node.x !== undefined && node.y !== undefined) {
          const key = node.data.service_type;
          const existing = serviceTypeCenters.get(key) || { x: 0, y: 0, count: 0 };
          serviceTypeCenters.set(key, {
            x: existing.x + node.x,
            y: existing.y + node.y,
            count: existing.count + 1,
          });
        }
      });
      // Normalize centers
      serviceTypeCenters.forEach((center) => {
        if (center.count > 0) {
          center.x /= center.count;
          center.y /= center.count;
        } else {
          center.x = 0;
          center.y = 0;
        }
      });

      // Update or add nodes
      const updatedNodes: SimulationNode[] = nodes.map(node => {
        const existing = existingNodeMap.get(node.id);
        if (existing) {
          // Reuse existing node, update data only
          existing.data = node;
          return existing;
        } else {
          // New node: use persisted position or seed near service_type cluster
          const persisted = persistedPositionsRef.current.get(node.id);
          if (persisted && persisted.x !== undefined && persisted.y !== undefined) {
            return {
              id: node.id,
              data: node,
              x: persisted.x,
              y: persisted.y,
              vx: persisted.vx ?? 0,
              vy: persisted.vy ?? 0,
              fx: persisted.fx ?? undefined,
              fy: persisted.fy ?? undefined,
            };
          } else {
            const center = serviceTypeCenters.get(node.service_type) || { x: 0, y: 0, count: 0 };
            const initialPos = seedPosition(node.id, node.service_type, { x: center.x, y: center.y }, 50);
            return {
              id: node.id,
              data: node,
              x: initialPos.x,
              y: initialPos.y,
              vx: 0,
              vy: 0,
              fx: undefined,
              fy: undefined,
            };
          }
        }
      });

      // Remove nodes that no longer exist
      const nodeIds = new Set(nodes.map(n => n.id));
      const nodesToRemove = existingNodes.filter(n => !nodeIds.has(n.id));
      nodesToRemove.forEach(n => {
        persistedPositionsRef.current.delete(n.id);
        pinnedNodesRef.current.delete(n.id);
      });

      // Update links
      const updatedLinks: SimulationLink[] = edges.map(edge => ({
        id: edge.id,
        source: edge.from_node_id,
        target: edge.to_node_id,
        data: edge,
      }));

      // Update simulation
      simulation.nodes(updatedNodes);
      const linkForce = simulation.force('link') as d3Force.ForceLink<SimulationNode, SimulationLink>;
      if (linkForce) {
        linkForce.links(updatedLinks);
      }

      // Restart simulation with gentle alpha
      simulation.alphaTarget(0.1).restart();
      setTimeout(() => {
        simulation?.alphaTarget(0);
      }, 1000);
    }

    // Update node positions on tick
    simulation.on('tick', () => {
      const positions = new Map<string, { x: number; y: number }>();
      const simNodes = simulation.nodes();
      
      // Persist positions for next render
      simNodes.forEach(node => {
        if (node.x !== undefined && node.y !== undefined) {
          persistedPositionsRef.current.set(node.id, {
            x: node.x,
            y: node.y,
            vx: node.vx,
            vy: node.vy,
            fx: node.fx ?? undefined,
            fy: node.fy ?? undefined,
          });
          positions.set(node.id, { x: node.x, y: node.y });
        }
      });
      
      if (!topologyLayer) return;
      
      // Update link positions (use edgesLayer if available, fallback to topologyLayer)
      const layerToUse = edgesLayer || topologyLayer;
      if (!layerToUse) return;
      
      layerToUse.selectAll<SVGLineElement, SimulationLink>('.link')
        .attr('x1', d => {
          const source = d.source as SimulationNode;
          return source.x || 0;
        })
        .attr('y1', d => (d.source as SimulationNode).y || 0)
        .attr('x2', d => {
          const target = d.target as SimulationNode;
          return target.x || 0;
        })
        .attr('y2', d => (d.target as SimulationNode).y || 0);

      // Update node positions (use nodesLayer if available, fallback to topologyLayer)
      const nodesLayerToUse = nodesLayer || topologyLayer;
      if (nodesLayerToUse) {
        nodesLayerToUse.selectAll<SVGCircleElement, SimulationNode>('.node')
          .attr('cx', d => d.x || 0)
          .attr('cy', d => d.y || 0);

        // Update node labels
        nodesLayerToUse.selectAll<SVGTextElement, SimulationNode>('.node-label')
          .attr('x', d => d.x || 0)
          .attr('y', d => (d.y || 0) + 20);

        // Update pin indicators
        nodesLayerToUse.selectAll<SVGCircleElement, SimulationNode>('.node')
          .classed('pinned', d => pinnedNodesRef.current.has(d.id));
      }

      setNodePositions(new Map(positions));
    });

    // Draw edges (use edgesLayer if available, fallback to topologyLayer)
    const edgesLayerToUse = edgesLayer || topologyLayer;
    if (!edgesLayerToUse) return;
    
    edgesLayerToUse.selectAll<SVGLineElement, SimulationLink>('.link')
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
      .attr('data-edge-id', d => d.data.id)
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

    // Draw nodes (use nodesLayer if available, fallback to topologyLayer)
    const nodesLayerToUse = nodesLayer || topologyLayer;
    if (!nodesLayerToUse) return;
    
    nodesLayerToUse.selectAll<SVGCircleElement, SimulationNode>('.node')
      .data(simulation.nodes(), d => d.id)
      .enter()
      .append('circle')
      .attr('class', 'node')
      .attr('data-node-id', d => d.id)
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
    nodesLayerToUse.selectAll<SVGTextElement, SimulationNode>('.node-label')
      .data(simulation.nodes(), d => d.id)
      .enter()
      .append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('fill', '#f9fafb')
      .attr('font-size', '12px')
      .text(d => d.id.split('-').pop() || d.id);

    // Setup zoom (only once)
    if (!svg.select('g.zoom-group').empty()) {
      // Zoom already set up
    } else {
      const zoom = d3Zoom.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        // Apply zoom transform to all layers
        if (edgesLayer) {
          edgesLayer.attr('transform', event.transform.toString());
        }
        if (flowLayer) {
          flowLayer.attr('transform', event.transform.toString());
        }
        if (nodesLayer) {
          nodesLayer.attr('transform', event.transform.toString());
        }
      });
      svg.call(zoom);
    }
  }, [nodes, edges, onNodeClick, onEdgeClick, unpinAllTrigger]);

  // Handle unpin all
  useEffect(() => {
    if (unpinAllTrigger === 0) return;
    
    const simulation = simulationRef.current;
    if (!simulation) return;

    const simNodes = simulation.nodes();
    simNodes.forEach(node => {
      node.fx = undefined;
      node.fy = undefined;
      pinnedNodesRef.current.delete(node.id);
      const persisted = persistedPositionsRef.current.get(node.id);
      if (persisted) {
        persisted.fx = undefined;
        persisted.fy = undefined;
      }
    });

    simulation.alphaTarget(0.1).restart();
    setTimeout(() => {
      simulation.alphaTarget(0);
    }, 500);
  }, [unpinAllTrigger]);

  // Expose unpin all function via callback prop
  useEffect(() => {
    if (onUnpinAll) {
      onUnpinAll(() => {
        setUnpinAllTrigger(prev => prev + 1);
      });
    }
  }, [onUnpinAll]);


  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg ref={svgRef} style={{ width: '100%', height: '100%' }}>
        {/* Layers in z-order: edges (bottom), flows (middle), nodes (top) */}
        <g className="edges-layer" data-layer="edges" />
        <g className="flow-layer" data-layer="flows">
          {flows.length > 0 && nodePositions.size > 0 && (
            <FlowOverlay
              flows={flows}
              edges={edges}
              nodePositions={nodePositions}
              onFlowClick={onFlowClick}
              onFlowHover={(edgeId) => {
                // Highlight edge and connected nodes on flow hover
                if (!svgRef.current) return;
                const svg = d3.select(svgRef.current);
                
                if (edgeId) {
                  const edge = edges.find(e => e.id === edgeId);
                  if (edge) {
                    // Highlight edge
                    svg.select(`g[data-layer="edges"]`)
                      .selectAll<SVGLineElement, unknown>('.link')
                      .filter(function() {
                        const line = this as SVGLineElement;
                        return line.getAttribute('data-edge-id') === edgeId;
                      })
                      .attr('stroke', '#3b82f6')
                      .attr('stroke-width', 3);
                    
                    // Highlight connected nodes
                    svg.select(`g[data-layer="nodes"]`)
                      .selectAll<SVGCircleElement, unknown>('.node')
                      .filter(function() {
                        const circle = this as SVGCircleElement;
                        const nodeId = circle.getAttribute('data-node-id');
                        return nodeId === edge.from_node_id || nodeId === edge.to_node_id;
                      })
                      .attr('stroke', '#3b82f6')
                      .attr('stroke-width', 3);
                  }
                } else {
                  // Reset highlights
                  svg.select(`g[data-layer="edges"]`)
                    .selectAll<SVGLineElement, unknown>('.link')
                    .attr('stroke', '#6b7280')
                    .attr('stroke-width', 2);
                  
                  svg.select(`g[data-layer="nodes"]`)
                    .selectAll<SVGCircleElement, unknown>('.node')
                    .attr('stroke', '#fff')
                    .attr('stroke-width', 2);
                }
              }}
            />
          )}
        </g>
        <g className="nodes-layer" data-layer="nodes" />
      </svg>
    </div>
  );
}
