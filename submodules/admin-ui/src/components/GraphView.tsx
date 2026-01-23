// Package components provides React components for graph visualization.
// Purpose: D3 force-directed graph with zoom/pan, nodes, edges, and flow overlay.
// If you are an AI agent: Keep D3 code clean. Use React refs for D3 DOM manipulation.

import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import type { Graph, Node, EdgeData } from '../types/graph'
import {
  getServiceTypeColor,
  getServiceTypeShape,
  getNodeDisplayName,
  getEdgeLabel,
  getNodeStatusColor,
} from '../utils/graph'

interface GraphViewProps {
  graph: Graph
  selectedNodeId: string | null
  selectedEdgeId: string | null
  onNodeClick: (node: Node) => void
  onEdgeClick: (edge: EdgeData) => void
  onDeselect: () => void
}

export function GraphView({
  graph,
  selectedNodeId,
  selectedEdgeId,
  onNodeClick,
  onEdgeClick,
  onDeselect,
}: GraphViewProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)

  useEffect(() => {
    if (!svgRef.current || graph.nodes.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const width = svgRef.current.clientWidth || 800
    const height = svgRef.current.clientHeight || 600

    // Create container for zoom/pan
    const g = svg.append('g')

    // Zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform)
      })

    svg.call(zoom)

    // Prepare edges with source/target references for D3
    const edgesWithRefs = graph.edges.map((edge) => {
      const source = graph.nodes.find((n) => n.id === edge.from_node_id)
      const target = graph.nodes.find((n) => n.id === edge.to_node_id)
      return {
        ...edge,
        source: source || edge.from_node_id,
        target: target || edge.to_node_id,
      }
    })

    // Force simulation
    const simulation = d3
      .forceSimulation(graph.nodes)
      .force(
        'link',
        d3
          .forceLink<Node, typeof edgesWithRefs[0]>(edgesWithRefs)
          .id((d) => d.id)
          .distance(100)
      )
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))

    // Draw edges
    const edges = g
      .append('g')
      .attr('class', 'edges')
      .selectAll<SVGLineElement, typeof edgesWithRefs[0]>('line')
      .data(edgesWithRefs)
      .enter()
      .append('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 2)
      .attr('marker-end', 'url(#arrowhead)')
      .style('opacity', (d) => {
        if (selectedEdgeId === d.id) return 1
        if (hoveredNodeId) {
          const nodeId = typeof d.source === 'object' ? d.source?.id : d.source
          const targetId = typeof d.target === 'object' ? d.target?.id : d.target
          return nodeId === hoveredNodeId || targetId === hoveredNodeId ? 1 : 0.3
        }
        if (selectedNodeId) {
          const nodeId = typeof d.source === 'object' ? d.source?.id : d.source
          const targetId = typeof d.target === 'object' ? d.target?.id : d.target
          return nodeId === selectedNodeId || targetId === selectedNodeId ? 1 : 0.3
        }
        return 0.6
      })
      .on('click', (event, d) => {
        event.stopPropagation()
        // Convert back to original edge format
        const originalEdge = graph.edges.find((e) => e.id === d.id)
        if (originalEdge) {
          onEdgeClick(originalEdge)
        }
      })

    // Edge labels
    const edgeLabels = g
      .append('g')
      .attr('class', 'edge-labels')
      .selectAll<SVGTextElement, typeof edgesWithRefs[0]>('text')
      .data(edgesWithRefs)
      .enter()
      .append('text')
      .attr('font-size', '10px')
      .attr('fill', '#64748b')
      .text((d) => getEdgeLabel(d))
      .style('opacity', (d) => {
        if (selectedEdgeId === d.id) return 1
        if (hoveredNodeId) {
          const nodeId = typeof d.source === 'object' ? d.source?.id : d.source
          const targetId = typeof d.target === 'object' ? d.target?.id : d.target
          return nodeId === hoveredNodeId || targetId === hoveredNodeId ? 1 : 0
        }
        if (selectedNodeId) {
          const nodeId = typeof d.source === 'object' ? d.source?.id : d.source
          const targetId = typeof d.target === 'object' ? d.target?.id : d.target
          return nodeId === selectedNodeId || targetId === selectedNodeId ? 1 : 0
        }
        return 0.5
      })

    // Arrow marker
    svg
      .append('defs')
      .append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 15)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#94a3b8')

    // Draw nodes
    const nodes = g
      .append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(graph.nodes)
      .enter()
      .append('g')
      .attr('class', 'node')
      .call(
        d3
          .drag<SVGGElement, Node>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart()
            d.fx = d.x
            d.fy = d.y
          })
          .on('drag', (event, d) => {
            d.fx = event.x
            d.fy = event.y
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0)
            d.fx = undefined
            d.fy = undefined
          })
      )
      .on('click', (event, d) => {
        event.stopPropagation()
        onNodeClick(d)
      })
      .on('mouseenter', (_event, d) => {
        setHoveredNodeId(d.id)
      })
      .on('mouseleave', () => {
        setHoveredNodeId(null)
      })

    // Node shapes
    nodes.each(function (d) {
      const nodeGroup = d3.select<SVGGElement, Node>(this)
      const color = getServiceTypeColor(d.service_type)
      const shape = getServiceTypeShape(d.service_type)
      const isSelected = selectedNodeId === d.id
      const isHovered = hoveredNodeId === d.id
      const statusColor = getNodeStatusColor(d)

      if (shape === 'square') {
        nodeGroup
          .append('rect')
          .attr('width', 20)
          .attr('height', 20)
          .attr('x', -10)
          .attr('y', -10)
          .attr('fill', color)
          .attr('stroke', isSelected ? '#000' : statusColor)
          .attr('stroke-width', isSelected || isHovered ? 3 : 2)
          .attr('opacity', isHovered ? 1 : 0.9)
      } else if (shape === 'diamond') {
        nodeGroup
          .append('polygon')
          .attr('points', '-10,0 0,-10 10,0 0,10')
          .attr('fill', color)
          .attr('stroke', isSelected ? '#000' : statusColor)
          .attr('stroke-width', isSelected || isHovered ? 3 : 2)
          .attr('opacity', isHovered ? 1 : 0.9)
      } else {
        nodeGroup
          .append('circle')
          .attr('r', 10)
          .attr('fill', color)
          .attr('stroke', isSelected ? '#000' : statusColor)
          .attr('stroke-width', isSelected || isHovered ? 3 : 2)
          .attr('opacity', isHovered ? 1 : 0.9)
      }

      // Node label
      nodeGroup
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('dy', 25)
        .attr('font-size', '12px')
        .attr('fill', '#1f2937')
        .text(getNodeDisplayName(d))
    })

    // Update positions on simulation tick
    simulation.on('tick', () => {
      edges
        .attr('x1', (d) => {
          const source = typeof d.source === 'object' ? d.source : null
          return source?.x ?? 0
        })
        .attr('y1', (d) => {
          const source = typeof d.source === 'object' ? d.source : null
          return source?.y ?? 0
        })
        .attr('x2', (d) => {
          const target = typeof d.target === 'object' ? d.target : null
          return target?.x ?? 0
        })
        .attr('y2', (d) => {
          const target = typeof d.target === 'object' ? d.target : null
          return target?.y ?? 0
        })

      edgeLabels
        .attr('x', (d) => {
          const source = typeof d.source === 'object' ? d.source : null
          const target = typeof d.target === 'object' ? d.target : null
          return ((source?.x ?? 0) + (target?.x ?? 0)) / 2
        })
        .attr('y', (d) => {
          const source = typeof d.source === 'object' ? d.source : null
          const target = typeof d.target === 'object' ? d.target : null
          return ((source?.y ?? 0) + (target?.y ?? 0)) / 2
        })

      nodes.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`)
    })

    // Click background to deselect
    svg.on('click', () => {
      onDeselect()
    })

    return () => {
      simulation.stop()
    }
  }, [graph, selectedNodeId, selectedEdgeId, hoveredNodeId, onNodeClick, onEdgeClick, onDeselect])

  return (
    <svg
      ref={svgRef}
      style={{ width: '100%', height: '100%', border: '1px solid #e5e7eb' }}
    />
  )
}
