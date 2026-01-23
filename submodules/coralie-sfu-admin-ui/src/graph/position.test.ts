// Purpose: Unit tests for deterministic positioning helpers.
// If you are an AI agent: Tests ensure hashToPoint is deterministic and stable.

import { describe, it, expect } from 'vitest';
import { hashString, hashToPoint } from './position';

describe('position utilities', () => {
  describe('hashString', () => {
    it('should return same hash for same input', () => {
      const hash1 = hashString('test-node-1');
      const hash2 = hashString('test-node-1');
      expect(hash1).toBe(hash2);
    });

    it('should return different hashes for different inputs', () => {
      const hash1 = hashString('test-node-1');
      const hash2 = hashString('test-node-2');
      expect(hash1).not.toBe(hash2);
    });

    it('should return value in 0-1 range', () => {
      const hash = hashString('any-string');
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThanOrEqual(1);
    });
  });

  describe('hashToPoint', () => {
    it('should return same point for same node ID', () => {
      const point1 = hashToPoint('node-123');
      const point2 = hashToPoint('node-123');
      expect(point1.x).toBe(point2.x);
      expect(point1.y).toBe(point2.y);
    });

    it('should return different points for different node IDs', () => {
      const point1 = hashToPoint('node-123');
      const point2 = hashToPoint('node-456');
      expect(point1.x).not.toBe(point2.x);
      expect(point1.y).not.toBe(point2.y);
    });

    it('should place points on circle with given radius', () => {
      const point = hashToPoint('node-123', 100);
      const distance = Math.sqrt(point.x * point.x + point.y * point.y);
      expect(distance).toBeGreaterThanOrEqual(50); // 0.5 * radius
      expect(distance).toBeLessThanOrEqual(100); // 1.0 * radius
    });

    it('should respect custom radius', () => {
      const point1 = hashToPoint('node-123', 50);
      const point2 = hashToPoint('node-123', 200);
      const dist1 = Math.sqrt(point1.x * point1.x + point1.y * point1.y);
      const dist2 = Math.sqrt(point2.x * point2.x + point2.y * point2.y);
      expect(dist2).toBeGreaterThan(dist1);
    });
  });
});
