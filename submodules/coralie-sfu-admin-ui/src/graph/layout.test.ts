// Purpose: Unit tests for deterministic layout helpers.
// If you are an AI agent: Tests ensure hashToUnitPoint and seedPosition are deterministic and stable.

import { describe, it, expect } from 'vitest';
import { hashToUnitPoint, seedPosition } from './layout';

describe('layout helpers', () => {
  describe('hashToUnitPoint', () => {
    it('should return same point for same input', () => {
      const point1 = hashToUnitPoint('test-id-1');
      const point2 = hashToUnitPoint('test-id-1');
      expect(point1.x).toBe(point2.x);
      expect(point1.y).toBe(point2.y);
    });

    it('should return different points for different inputs', () => {
      const point1 = hashToUnitPoint('test-id-1');
      const point2 = hashToUnitPoint('test-id-2');
      expect(point1.x).not.toBe(point2.x);
      expect(point1.y).not.toBe(point2.y);
    });

    it('should return points in unit circle range', () => {
      const point = hashToUnitPoint('any-id');
      const distance = Math.sqrt(point.x * point.x + point.y * point.y);
      expect(distance).toBeGreaterThanOrEqual(0);
      expect(distance).toBeLessThanOrEqual(1);
      expect(point.x).toBeGreaterThanOrEqual(-1);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(-1);
      expect(point.y).toBeLessThanOrEqual(1);
    });
  });

  describe('seedPosition', () => {
    it('should return same position for same inputs', () => {
      const pos1 = seedPosition('node-1', 'polycore', { x: 0, y: 0 }, 100);
      const pos2 = seedPosition('node-1', 'polycore', { x: 0, y: 0 }, 100);
      expect(pos1.x).toBe(pos2.x);
      expect(pos1.y).toBe(pos2.y);
    });

    it('should return different positions for different ids', () => {
      const pos1 = seedPosition('node-1', 'polycore', { x: 0, y: 0 }, 100);
      const pos2 = seedPosition('node-2', 'polycore', { x: 0, y: 0 }, 100);
      expect(pos1.x).not.toBe(pos2.x);
      expect(pos1.y).not.toBe(pos2.y);
    });

    it('should place nodes near center within radius', () => {
      const center = { x: 50, y: 50 };
      const radius = 30;
      const pos = seedPosition('node-1', 'polycore', center, radius);
      const distance = Math.sqrt(
        (pos.x - center.x) * (pos.x - center.x) + (pos.y - center.y) * (pos.y - center.y)
      );
      expect(distance).toBeLessThanOrEqual(radius);
    });

    it('should respect different group keys', () => {
      const pos1 = seedPosition('node-1', 'polycore', { x: 0, y: 0 }, 100);
      const pos2 = seedPosition('node-1', 'edgerelay', { x: 0, y: 0 }, 100);
      // Different group keys should produce different positions
      expect(pos1.x).not.toBe(pos2.x);
      expect(pos1.y).not.toBe(pos2.y);
    });
  });
});
