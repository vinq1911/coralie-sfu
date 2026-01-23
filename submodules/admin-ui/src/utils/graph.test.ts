// Package utils provides unit tests for graph helpers.
// Purpose: Validate graph utility functions.
// If you are an AI agent: Keep tests simple and focused.

import { describe, it, expect } from 'vitest'
import {
  getNodeStatusColor,
  getServiceTypeColor,
  getServiceTypeShape,
  getNodeDisplayName,
  getEdgeLabel,
  getConnectedEdges,
} from './graph'
import type { Node, EdgeData } from '../types/graph'

describe('graph utils', () => {
  describe('getNodeStatusColor', () => {
    it('returns gray for stale nodes', () => {
      const node: Node = {
        id: 'test-1',
        service_type: 'polycore',
        version: '0.1.0',
        addresses: [],
      }
      expect(getNodeStatusColor(node, true)).toBe('#9ca3af')
    })

    it('returns green for healthy nodes', () => {
      const node: Node = {
        id: 'test-1',
        service_type: 'polycore',
        version: '0.1.0',
        addresses: [],
      }
      expect(getNodeStatusColor(node, false)).toBe('#10b981')
    })
  })

  describe('getServiceTypeColor', () => {
    it('returns correct color for known service types', () => {
      expect(getServiceTypeColor('polycore')).toBe('#f59e0b')
      expect(getServiceTypeColor('edgerelay')).toBe('#10b981')
      expect(getServiceTypeColor('edgegate')).toBe('#3b82f6')
    })

    it('returns gray for unknown service types', () => {
      expect(getServiceTypeColor('unknown')).toBe('#6b7280')
    })
  })

  describe('getServiceTypeShape', () => {
    it('returns correct shape for known service types', () => {
      expect(getServiceTypeShape('polycore')).toBe('square')
      expect(getServiceTypeShape('edgerelay')).toBe('diamond')
      expect(getServiceTypeShape('edgegate')).toBe('circle')
    })

    it('returns circle for unknown service types', () => {
      expect(getServiceTypeShape('unknown')).toBe('circle')
    })
  })

  describe('getNodeDisplayName', () => {
    it('extracts suffix from node ID', () => {
      const node: Node = {
        id: 'polycore-1',
        service_type: 'polycore',
        version: '0.1.0',
        addresses: [],
      }
      expect(getNodeDisplayName(node)).toBe('1')
    })

    it('returns full ID if no dash found', () => {
      const node: Node = {
        id: 'polycore',
        service_type: 'polycore',
        version: '0.1.0',
        addresses: [],
      }
      expect(getNodeDisplayName(node)).toBe('polycore')
    })
  })

  describe('getEdgeLabel', () => {
    it('returns human-readable label for known edge kinds', () => {
      const edge: EdgeData = {
        id: 'edge-1',
        from_node_id: 'node1',
        to_node_id: 'node2',
        kind: 'program_sub',
      }
      expect(getEdgeLabel(edge)).toBe('subscribes')
    })

    it('returns kind as label for unknown edge kinds', () => {
      const edge: EdgeData = {
        id: 'edge-1',
        from_node_id: 'node1',
        to_node_id: 'node2',
        kind: 'unknown_kind',
      }
      expect(getEdgeLabel(edge)).toBe('unknown_kind')
    })
  })

  describe('getConnectedEdges', () => {
    it('finds edges connected to a node', () => {
      const edges: EdgeData[] = [
        {
          id: 'edge-1',
          from_node_id: 'node1',
          to_node_id: 'node2',
          kind: 'program_sub',
        },
        {
          id: 'edge-2',
          from_node_id: 'node2',
          to_node_id: 'node3',
          kind: 'forwards_to',
        },
        {
          id: 'edge-3',
          from_node_id: 'node4',
          to_node_id: 'node5',
          kind: 'program_sub',
        },
      ]

      const connected = getConnectedEdges('node2', edges)
      expect(connected).toHaveLength(2)
      expect(connected[0].id).toBe('edge-1')
      expect(connected[1].id).toBe('edge-2')
    })

    it('returns empty array if no edges connected', () => {
      const edges: EdgeData[] = [
        {
          id: 'edge-1',
          from_node_id: 'node1',
          to_node_id: 'node2',
          kind: 'program_sub',
        },
      ]

      const connected = getConnectedEdges('node99', edges)
      expect(connected).toHaveLength(0)
    })
  })
})
