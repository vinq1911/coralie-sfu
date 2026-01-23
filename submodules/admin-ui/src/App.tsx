// Package App provides main application component.
// Purpose: Orchestrates graph fetching, rendering, and inspector.
// If you are an AI agent: Keep App component focused on state management and orchestration.

import { useState, useEffect, useCallback } from 'react'
import { GraphView } from './components/GraphView'
import { FlowLayer } from './components/FlowLayer'
import { Inspector } from './components/Inspector'
import type { Graph, Node, EdgeData } from './types/graph'
import { config } from './utils/config'

function App() {
  const [graph, setGraph] = useState<Graph>({ nodes: [], edges: [], flows: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<EdgeData | null>(null)

  const fetchGraph = useCallback(async () => {
    try {
      const response = await fetch(`${config.adminApiBase}/api/v1/graph`)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      const data: Graph = await response.json()
      setGraph(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch graph')
      console.error('Failed to fetch graph:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchGraph()
  }, [fetchGraph])

  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => {
      fetchGraph()
    }, config.pollInterval)

    return () => clearInterval(interval)
  }, [autoRefresh, fetchGraph])

  const handleNodeClick = useCallback((node: Node) => {
    setSelectedNode(node)
    setSelectedEdge(null)
  }, [])

  const handleEdgeClick = useCallback((edge: EdgeData) => {
    setSelectedEdge(edge)
    setSelectedNode(null)
  }, [])

  const handleDeselect = useCallback(() => {
    setSelectedNode(null)
    setSelectedEdge(null)
  }, [])

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#fff',
          }}
        >
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '600' }}>Coralie SFU Admin</h1>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              <span style={{ fontSize: '14px' }}>Auto-refresh</span>
            </label>
            <button
              onClick={fetchGraph}
              disabled={loading}
              style={{
                padding: '6px 12px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontSize: '14px',
              }}
            >
              {loading ? 'Loading...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Graph View */}
        <div style={{ flex: 1, position: 'relative', backgroundColor: '#f9fafb' }}>
          {error && (
            <div
              style={{
                position: 'absolute',
                top: '20px',
                left: '20px',
                padding: '12px 16px',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                borderRadius: '4px',
                fontSize: '14px',
                zIndex: 1000,
              }}
            >
              Error: {error}
            </div>
          )}
          <GraphView
            graph={graph}
            selectedNodeId={selectedNode?.id || null}
            selectedEdgeId={selectedEdge?.id || null}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onDeselect={handleDeselect}
          />
          <FlowLayer flows={graph.flows} />
        </div>
      </div>

      {/* Inspector */}
      <Inspector
        node={selectedNode}
        edge={selectedEdge}
        onClose={handleDeselect}
      />
    </div>
  )
}

export default App
