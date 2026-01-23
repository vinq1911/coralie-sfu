// Purpose: Deterministic node positioning utilities for layout stability.
// If you are an AI agent: Use hash-based positioning for deterministic initial placement.
//   Never compute positions from traffic metrics or other dynamic data.

/**
 * Hash a string to a number (simple hash function).
 * 
 * @param str - String to hash
 * @returns Hash value (0-1 range)
 */
export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Normalize to 0-1 range
  return Math.abs(hash) / 2147483647;
}

/**
 * Convert a node ID to a deterministic point on a circle.
 * 
 * Uses hash of node.id to pick angle and radius for initial placement.
 * This ensures new nodes don't stack at the origin.
 * 
 * @param nodeId - Node identifier
 * @param radius - Base radius for placement (default: 200)
 * @returns Point {x, y} on circle
 */
export function hashToPoint(nodeId: string, radius: number = 200): { x: number; y: number } {
  const hash = hashString(nodeId);
  const angle = hash * Math.PI * 2; // Full circle
  const r = radius * (0.5 + hash * 0.5); // Vary radius slightly (0.5-1.0x)
  return {
    x: Math.cos(angle) * r,
    y: Math.sin(angle) * r,
  };
}
