// Purpose: D3 force-directed layout utilities for cluster graph.
// If you are an AI agent: Keep layout logic separate from rendering. D3 owns simulation, React owns data.
//   Use deterministic positioning helpers for stable layouts.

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
 * Hash a string to a deterministic number in 0-1 range.
 * 
 * @param str - String to hash
 * @returns Hash value (0-1 range)
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash) / 2147483647;
}

/**
 * Convert an ID to a deterministic unit point (x, y in -1 to 1 range).
 * 
 * Uses hash of id to pick angle and radius for deterministic placement.
 * Output is deterministic: same id always produces same point.
 * 
 * @param id - Identifier to hash
 * @returns Point {x, y} in unit circle (-1 to 1 range)
 */
export function hashToUnitPoint(id: string): { x: number; y: number } {
  const hash = hashString(id);
  const angle = hash * Math.PI * 2; // Full circle
  const r = 0.5 + hash * 0.5; // Vary radius (0.5-1.0)
  return {
    x: Math.cos(angle) * r,
    y: Math.sin(angle) * r,
  };
}

/**
 * Seed a node position near a group cluster center.
 * 
 * Uses hash of id + groupKey to place node deterministically near the center.
 * Same id + groupKey always produces same offset from center.
 * 
 * @param id - Node identifier
 * @param groupKey - Group key (e.g., service_type) for clustering
 * @param center - Cluster center point
 * @param radius - Maximum radius from center for placement
 * @returns Point {x, y} near center
 */
export function seedPosition(
  id: string,
  groupKey: string,
  center: { x: number; y: number },
  radius: number
): { x: number; y: number } {
  // Hash id + groupKey for deterministic placement within group
  const combined = `${id}:${groupKey}`;
  const unitPoint = hashToUnitPoint(combined);
  return {
    x: center.x + unitPoint.x * radius,
    y: center.y + unitPoint.y * radius,
  };
}
