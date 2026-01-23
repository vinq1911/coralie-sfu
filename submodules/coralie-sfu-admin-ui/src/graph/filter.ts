// Purpose: Graph filtering utilities for room-focused view.
// If you are an AI agent: Filtering is UI-only, never changes Admin API contract.
//   Filter by room_id from edge.metadata.room_id or flow.labels.room_id.

import type { Node, Edge, TrafficFlow } from './types';

export type LayoutMode = 'cluster' | 'room';

/**
 * Filter graph data by room_id.
 * 
 * Rules:
 * - Always include ControlDirectory/RoomDirectory nodes (anchor)
 * - Include nodes/edges where edge.metadata.room_id matches
 * - Include flows where flow.labels.room_id matches
 * - Include connected nodes (PolyCore, EdgeRelay, EdgePop) via edges
 * 
 * @param nodes - All nodes
 * @param edges - All edges
 * @param flows - All flows (optional)
 * @param roomId - Room ID to filter by
 * @returns Filtered nodes, edges, and flows
 */
export function filterByRoom(
  nodes: Node[],
  edges: Edge[],
  flows: TrafficFlow[] | undefined,
  roomId: string
): { nodes: Node[]; edges: Edge[]; flows: TrafficFlow[] } {
  if (!roomId.trim()) {
    return { nodes, edges, flows: flows || [] };
  }

  // Always include ControlDirectory/RoomDirectory nodes (anchor)
  const anchorNodeIds = new Set<string>();
  nodes.forEach(node => {
    const serviceType = node.service_type.toLowerCase();
    if (serviceType === 'roomdirectory' || serviceType === 'controldirectory') {
      anchorNodeIds.add(node.id);
    }
  });

  // Find edges with matching room_id
  const matchingEdgeIds = new Set<string>();
  const matchingNodeIds = new Set<string>(anchorNodeIds);

  edges.forEach(edge => {
    const edgeRoomId = edge.metadata?.room_id;
    if (typeof edgeRoomId === 'string' && edgeRoomId === roomId) {
      matchingEdgeIds.add(edge.id);
      matchingNodeIds.add(edge.from_node_id);
      matchingNodeIds.add(edge.to_node_id);
    }
  });

  // Find flows with matching room_id and include their edge/node references
  const matchingFlowIds = new Set<string>();
  if (flows) {
    flows.forEach(flow => {
      const flowRoomId = flow.labels?.room_id;
      if (typeof flowRoomId === 'string' && flowRoomId === roomId) {
        matchingFlowIds.add(flow.id);
        matchingNodeIds.add(flow.from_instance_id);
        matchingNodeIds.add(flow.to_instance_id);
        // Include the edge referenced by this flow
        const edge = edges.find(e => e.id === flow.edge_id);
        if (edge) {
          matchingEdgeIds.add(edge.id);
          matchingNodeIds.add(edge.from_node_id);
          matchingNodeIds.add(edge.to_node_id);
        }
      }
    });
  }

  // Expand to include connected nodes (PolyCore, EdgeRelay, EdgePop) via edges
  // This ensures we show the full room topology even if some edges don't have room_id metadata
  const expandedNodeIds = new Set(matchingNodeIds);
  let changed = true;
  while (changed) {
    changed = false;
    edges.forEach(edge => {
      const fromMatches = expandedNodeIds.has(edge.from_node_id);
      const toMatches = expandedNodeIds.has(edge.to_node_id);
      
      if (fromMatches || toMatches) {
        // Include this edge and both nodes
        matchingEdgeIds.add(edge.id);
        if (!expandedNodeIds.has(edge.from_node_id)) {
          expandedNodeIds.add(edge.from_node_id);
          changed = true;
        }
        if (!expandedNodeIds.has(edge.to_node_id)) {
          expandedNodeIds.add(edge.to_node_id);
          changed = true;
        }
      }
    });
  }

  // Filter nodes
  const filteredNodes = nodes.filter(node => expandedNodeIds.has(node.id));

  // Filter edges (include edges between filtered nodes)
  const filteredEdges = edges.filter(edge =>
    expandedNodeIds.has(edge.from_node_id) && expandedNodeIds.has(edge.to_node_id)
  );

  // Filter flows (only flows that match room_id or reference filtered edges)
  const filteredFlows = (flows || []).filter(flow => {
    if (matchingFlowIds.has(flow.id)) {
      return true;
    }
    // Include flows whose edge is in the filtered set
    return filteredEdges.some(e => e.id === flow.edge_id);
  });

  return {
    nodes: filteredNodes,
    edges: filteredEdges,
    flows: filteredFlows,
  };
}

/**
 * Extract unique room IDs from graph data.
 * 
 * @param edges - All edges
 * @param flows - All flows (optional)
 * @returns Set of unique room IDs
 */
export function extractRoomIds(edges: Edge[], flows: TrafficFlow[] | undefined): string[] {
  const roomIds = new Set<string>();

  edges.forEach(edge => {
    const roomId = edge.metadata?.room_id;
    if (typeof roomId === 'string' && roomId.trim()) {
      roomIds.add(roomId);
    }
  });

  if (flows) {
    flows.forEach(flow => {
      const roomId = flow.labels?.room_id;
      if (typeof roomId === 'string' && roomId.trim()) {
        roomIds.add(roomId);
      }
    });
  }

  return Array.from(roomIds).sort();
}
