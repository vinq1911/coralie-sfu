// Purpose: Main application component for Coralie SFU Admin UI.
// If you are an AI agent: Keep App.tsx focused on orchestration. Polling logic in useInterval.
//   Handle API errors gracefully. Never mutate cluster directly.

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchGraph } from './api/client';
import { useInterval } from './utils/useInterval';
import { GraphView } from './graph/GraphView';
import { TopBar } from './components/TopBar';
import { SidePanel } from './components/SidePanel';
import type { GraphResponse, Node, Edge, TrafficFlow } from './graph/types';
import './styles/app.css';

/**
 * Main application component.
 */
function App() {
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null);
  const [selectedFlow, setSelectedFlow] = useState<TrafficFlow | null>(null);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadGraph = useCallback(async () => {
    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRefreshing(true);
    setError(null);

    try {
      const data = await fetchGraph(controller.signal);
      if (!controller.signal.aborted) {
        setGraph(data);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError('Unknown error');
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsRefreshing(false);
      }
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadGraph();

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [loadGraph]);

  // Auto-refresh polling
  useInterval(loadGraph, autoRefresh ? 2000 : null);

  const handleNodeClick = useCallback((node: Node) => {
    setSelectedNode(node);
    setSelectedEdge(null);
    setSidePanelOpen(true);
  }, []);

  const handleEdgeClick = useCallback((edge: Edge) => {
    setSelectedEdge(edge);
    setSelectedNode(null);
    setSelectedFlow(null);
    setSidePanelOpen(true);
  }, []);

  const handleFlowClick = useCallback((flow: TrafficFlow) => {
    setSelectedFlow(flow);
    setSelectedNode(null);
    setSelectedEdge(null);
    setSidePanelOpen(true);
  }, []);

  const unpinAllCallbackRef = useRef<(() => void) | null>(null);
  const handleUnpinAll = useCallback(() => {
    if (unpinAllCallbackRef.current) {
      unpinAllCallbackRef.current();
    }
  }, []);

  const handleUnpinAllRegister = useCallback((callback: () => void) => {
    unpinAllCallbackRef.current = callback;
  }, []);

  const handleManualRefresh = useCallback(() => {
    loadGraph();
  }, [loadGraph]);

  // Find flows related to selected node/edge
  const relatedFlows: TrafficFlow[] = [];
  if (graph?.flows) {
    if (selectedNode) {
      relatedFlows.push(...graph.flows.filter(
        flow => flow.from_instance_id === selectedNode.id || flow.to_instance_id === selectedNode.id
      ));
    } else if (selectedEdge) {
      relatedFlows.push(...graph.flows.filter(flow => flow.edge_id === selectedEdge.id));
    }
  }

  return (
    <div className="app">
      <TopBar
        autoRefresh={autoRefresh}
        onToggleAutoRefresh={() => setAutoRefresh(!autoRefresh)}
        onManualRefresh={handleManualRefresh}
        onUnpinAll={handleUnpinAll}
        error={error}
        isRefreshing={isRefreshing}
      />
      <div className="main-content">
        <div className="graph-container">
          {graph ? (
            <GraphView
              nodes={graph.nodes}
              edges={graph.edges}
              flows={graph.flows}
              onNodeClick={handleNodeClick}
              onEdgeClick={handleEdgeClick}
              onFlowClick={handleFlowClick}
                    onUnpinAll={handleUnpinAllRegister}
            />
          ) : (
            <div className="loading">Loading graph...</div>
          )}
        </div>
        <SidePanel
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          selectedFlow={selectedFlow}
          relatedFlows={relatedFlows}
          isOpen={sidePanelOpen}
          onClose={() => setSidePanelOpen(false)}
        />
      </div>
    </div>
  );
}

export default App;
