// Purpose: Side panel for displaying node/edge details.
// If you are an AI agent: Keep panel read-only. Display raw JSON + derived fields. Never mutate data.

import type { Node, Edge, TrafficFlow } from '../graph/types';
import type { LayoutMode } from '../graph/filter';

interface SidePanelProps {
  selectedNode: Node | null;
  selectedEdge: Edge | null;
  selectedFlow: TrafficFlow | null;
  relatedFlows: TrafficFlow[];
  isOpen: boolean;
  onClose: () => void;
  layoutMode: LayoutMode;
  roomId: string | null;
}

/**
 * Side panel component for displaying selected node/edge details.
 */
export function SidePanel({
  selectedNode,
  selectedEdge,
  selectedFlow,
  relatedFlows,
  isOpen,
  onClose,
  layoutMode,
  roomId,
}: SidePanelProps) {
  if (!isOpen) {
    return null;
  }

  const selectedItem = selectedNode || selectedEdge || selectedFlow;

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        width: '400px',
        backgroundColor: '#1f2937',
        color: '#f9fafb',
        borderLeft: '1px solid #374151',
        overflowY: 'auto',
        zIndex: 1000,
      }}
    >
      <div style={{ padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
            {selectedNode ? 'Node Details' : selectedEdge ? 'Edge Details' : selectedFlow ? 'Traffic Flow Details' : 'Details'}
          </h2>
          <button
            onClick={onClose}
            style={{
              padding: '4px 8px',
              backgroundColor: 'transparent',
              color: '#f9fafb',
              border: '1px solid #374151',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        {/* Layout mode indicator */}
        <div style={{ marginBottom: '16px', padding: '8px', backgroundColor: '#374151', borderRadius: '4px', fontSize: '12px' }}>
          <div><strong>View Mode:</strong> {layoutMode === 'cluster' ? 'Cluster View' : 'Room View'}</div>
          {layoutMode === 'room' && roomId && (
            <div style={{ marginTop: '4px' }}><strong>Room ID:</strong> {roomId}</div>
          )}
        </div>

        {selectedItem && (
          <div>
            <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Raw Data</h3>
            <pre
              style={{
                padding: '12px',
                backgroundColor: '#111827',
                borderRadius: '4px',
                fontSize: '12px',
                overflow: 'auto',
                marginBottom: '16px',
              }}
            >
              {JSON.stringify(selectedItem, null, 2)}
            </pre>

            {selectedNode && (
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Derived Fields</h3>
                <div style={{ fontSize: '12px', lineHeight: '1.6' }}>
                  <div><strong>ID:</strong> {selectedNode.id}</div>
                  <div><strong>Service Type:</strong> {selectedNode.service_type}</div>
                  <div><strong>Version:</strong> {selectedNode.version || 'N/A'}</div>
                  <div><strong>Node ID:</strong> {selectedNode.node_id || 'N/A'}</div>
                  {selectedNode.addresses && selectedNode.addresses.length > 0 && (
                    <div>
                      <strong>Addresses:</strong>
                      <ul style={{ margin: '4px 0', paddingLeft: '20px' }}>
                        {selectedNode.addresses.map((addr, i) => (
                          <li key={i}>{addr}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedEdge && (
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Derived Fields</h3>
                <div style={{ fontSize: '12px', lineHeight: '1.6' }}>
                  <div><strong>ID:</strong> {selectedEdge.id}</div>
                  <div><strong>Kind:</strong> {selectedEdge.kind}</div>
                  <div><strong>From:</strong> {selectedEdge.from_node_id}</div>
                  <div><strong>To:</strong> {selectedEdge.to_node_id}</div>
                </div>
              </div>
            )}

            {selectedFlow && (
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Derived Fields</h3>
                <div style={{ fontSize: '12px', lineHeight: '1.6' }}>
                  <div><strong>Flow ID:</strong> {selectedFlow.id}</div>
                  <div><strong>Edge ID:</strong> {selectedFlow.edge_id}</div>
                  <div><strong>Direction:</strong> {selectedFlow.direction}</div>
                  <div><strong>Protocol:</strong> {selectedFlow.protocol}</div>
                  <div><strong>Severity:</strong> {selectedFlow.severity}</div>
                  <div><strong>Bitrate:</strong> {selectedFlow.metrics.bitrate_bps.toFixed(0)} bps</div>
                  <div><strong>Packets/sec:</strong> {selectedFlow.metrics.packets_per_sec.toFixed(1)}</div>
                  <div><strong>Loss:</strong> {selectedFlow.metrics.packet_loss_pct.toFixed(2)}%</div>
                  <div><strong>Jitter:</strong> {selectedFlow.metrics.jitter_ms.toFixed(1)} ms</div>
                  <div><strong>Window:</strong> {selectedFlow.window.duration_ms}ms ({selectedFlow.window.sample_count} samples)</div>
                </div>
              </div>
            )}

            {relatedFlows.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>
                  Related Traffic Flows ({relatedFlows.length})
                </h3>
                <div style={{ fontSize: '12px' }}>
                  {relatedFlows.map(flow => (
                    <div
                      key={flow.id}
                      style={{
                        padding: '8px',
                        marginBottom: '8px',
                        backgroundColor: '#111827',
                        borderRadius: '4px',
                      }}
                    >
                      <div><strong>Flow ID:</strong> {flow.id}</div>
                      <div><strong>Severity:</strong> {flow.severity}</div>
                      <div><strong>Bitrate:</strong> {flow.metrics.bitrate_bps.toFixed(0)} bps</div>
                      <div><strong>Loss:</strong> {flow.metrics.packet_loss_pct.toFixed(2)}%</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
