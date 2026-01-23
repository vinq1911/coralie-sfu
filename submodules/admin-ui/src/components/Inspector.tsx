// Package components provides inspector panel component.
// Purpose: Shows details for selected node or edge in right side panel.
// If you are an AI agent: Keep inspector simple. Show JSON + derived fields.

import type { Node, EdgeData } from '../types/graph'

interface InspectorProps {
  node: Node | null
  edge: EdgeData | null
  onClose: () => void
}

export function Inspector({ node, edge, onClose }: InspectorProps) {
  if (!node && !edge) {
    return null
  }

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        width: '400px',
        height: '100vh',
        backgroundColor: '#fff',
        borderLeft: '1px solid #e5e7eb',
        padding: '20px',
        overflowY: 'auto',
        boxShadow: '-2px 0 8px rgba(0,0,0,0.1)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>
          {node ? 'Node Details' : 'Edge Details'}
        </h2>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '24px',
            cursor: 'pointer',
            color: '#6b7280',
          }}
        >
          ×
        </button>
      </div>

      {node && (
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            ID
          </h3>
          <p style={{ margin: '0 0 16px 0', fontFamily: 'monospace', fontSize: '12px' }}>
            {node.id}
          </p>

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            Service Type
          </h3>
          <p style={{ margin: '0 0 16px 0' }}>{node.service_type}</p>

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            Version
          </h3>
          <p style={{ margin: '0 0 16px 0' }}>{node.version}</p>

          {node.addresses.length > 0 && (
            <>
              <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
                Addresses
              </h3>
              <ul style={{ margin: '0 0 16px 0', paddingLeft: '20px' }}>
                {node.addresses.map((addr, i) => (
                  <li key={i} style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {addr}
                  </li>
                ))}
              </ul>
            </>
          )}

          {node.node_id && (
            <>
              <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
                Node ID
              </h3>
              <p style={{ margin: '0 0 16px 0', fontFamily: 'monospace', fontSize: '12px' }}>
                {node.node_id}
              </p>
            </>
          )}

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            Raw JSON
          </h3>
          <pre
            style={{
              backgroundColor: '#f3f4f6',
              padding: '12px',
              borderRadius: '4px',
              fontSize: '11px',
              overflow: 'auto',
              fontFamily: 'monospace',
            }}
          >
            {JSON.stringify(node, null, 2)}
          </pre>
        </div>
      )}

      {edge && (
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            ID
          </h3>
          <p style={{ margin: '0 0 16px 0', fontFamily: 'monospace', fontSize: '12px' }}>
            {edge.id}
          </p>

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            Kind
          </h3>
          <p style={{ margin: '0 0 16px 0' }}>{edge.kind}</p>

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            From
          </h3>
          <p style={{ margin: '0 0 16px 0', fontFamily: 'monospace', fontSize: '12px' }}>
            {edge.from_node_id}
          </p>

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            To
          </h3>
          <p style={{ margin: '0 0 16px 0', fontFamily: 'monospace', fontSize: '12px' }}>
            {edge.to_node_id}
          </p>

          {edge.metadata && (
            <>
              <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
                Metadata
              </h3>
              {edge.metadata.room_id && (
                <p style={{ margin: '0 0 8px 0' }}>
                  <strong>Room ID:</strong>{' '}
                  <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {String(edge.metadata.room_id)}
                  </span>
                </p>
              )}
              {edge.metadata.epoch && (
                <p style={{ margin: '0 0 16px 0' }}>
                  <strong>Epoch:</strong>{' '}
                  <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {String(edge.metadata.epoch)}
                  </span>
                </p>
              )}
            </>
          )}

          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px', color: '#374151' }}>
            Raw JSON
          </h3>
          <pre
            style={{
              backgroundColor: '#f3f4f6',
              padding: '12px',
              borderRadius: '4px',
              fontSize: '11px',
              overflow: 'auto',
              fontFamily: 'monospace',
            }}
          >
            {JSON.stringify(edge, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
