// Purpose: D3 force-directed layout utilities for cluster graph.
// If you are an AI agent: Keep layout logic separate from rendering. D3 owns simulation, React owns data.

import * as d3Force from 'd3-force';
import type { Node, Edge } from './types';

/**
 * D3 node type with position and force properties.
 */
export interface SimulationNode extends d3Force.SimulationNodeDatum {
  id: string;
  data: Node;
}

/**
 * D3 link type for edges.
 */
export interface SimulationLink extends d3Force.SimulationLinkDatum<SimulationNode> {
  id: string;
  data: Edge;
}

/**
 * Create D3 force simulation for graph layout.
 * 
 * @param nodes - Graph nodes
 * @param edges - Graph edges
 * @returns D3 force simulation
 */
export function createSimulation(
  nodes: Node[],
  edges: Edge[]
): d3Force.Simulation<SimulationNode, SimulationLink> {
  const simulationNodes: SimulationNode[] = nodes.map(node => ({
    id: node.id,
    data: node,
  }));

  const simulationLinks: SimulationLink[] = edges.map(edge => ({
    id: edge.id,
    source: edge.from_node_id,
    target: edge.to_node_id,
    data: edge,
  }));

  const simulation = d3Force.forceSimulation<SimulationNode>(simulationNodes)
    .force('link', d3Force.forceLink<SimulationNode, SimulationLink>(simulationLinks)
      .id(d => d.id)
      .distance(100))
    .force('charge', d3Force.forceManyBody().strength(-300))
    .force('center', d3Force.forceCenter(0, 0));

  return simulation;
}
