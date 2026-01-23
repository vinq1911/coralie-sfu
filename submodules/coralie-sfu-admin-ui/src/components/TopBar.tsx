// Purpose: Top navigation bar with title, refresh controls, and error indicator.
// If you are an AI agent: Keep controls simple. Error state must be visible but not intrusive.

import { StatusBadge } from './StatusBadge';
import type { LayoutMode } from '../graph/filter';

interface TopBarProps {
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => void;
  onUnpinAll?: () => void;
  error: string | null;
  isRefreshing: boolean;
  layoutMode: LayoutMode;
  onLayoutModeChange: (mode: LayoutMode) => void;
  roomId: string;
  onRoomIdChange: (roomId: string) => void;
  availableRoomIds: string[];
}

/**
 * Top navigation bar component.
 */
export function TopBar({
  autoRefresh,
  onToggleAutoRefresh,
  onManualRefresh,
  onUnpinAll,
  error,
  isRefreshing,
  layoutMode,
  onLayoutModeChange,
  roomId,
  onRoomIdChange,
  availableRoomIds,
}: TopBarProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        backgroundColor: '#1f2937',
        color: '#f9fafb',
        borderBottom: '1px solid #374151',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <h1 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>
          Coralie SFU Admin
        </h1>
        {error && (
          <StatusBadge status="degraded" label={`Error: ${error}`} />
        )}
        {isRefreshing && (
          <span style={{ fontSize: '12px', color: '#9ca3af' }}>Refreshing...</span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Layout mode selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px', borderRight: '1px solid #374151', borderLeft: '1px solid #374151' }}>
          <button
            onClick={() => onLayoutModeChange('cluster')}
            style={{
              padding: '6px 12px',
              backgroundColor: layoutMode === 'cluster' ? '#3b82f6' : '#374151',
              color: '#f9fafb',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
            }}
            title="Cluster View: Show full graph"
          >
            Cluster
          </button>
          <button
            onClick={() => onLayoutModeChange('room')}
            style={{
              padding: '6px 12px',
              backgroundColor: layoutMode === 'room' ? '#3b82f6' : '#374151',
              color: '#f9fafb',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
            }}
            title="Room View: Filter by room"
          >
            Room
          </button>
        </div>

        {/* Room selector (only in room mode) */}
        {layoutMode === 'room' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '14px', color: '#9ca3af' }}>Room ID:</label>
            {availableRoomIds.length > 0 ? (
              <select
                value={roomId}
                onChange={(e) => onRoomIdChange(e.target.value)}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#374151',
                  color: '#f9fafb',
                  border: '1px solid #4b5563',
                  borderRadius: '4px',
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                <option value="">Select room...</option>
                {availableRoomIds.map(id => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={roomId}
                onChange={(e) => onRoomIdChange(e.target.value)}
                placeholder="Enter room ID..."
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#374151',
                  color: '#f9fafb',
                  border: '1px solid #4b5563',
                  borderRadius: '4px',
                  fontSize: '14px',
                  width: '200px',
                }}
              />
            )}
          </div>
        )}

        {onUnpinAll && (
          <button
            onClick={onUnpinAll}
            style={{
              padding: '6px 12px',
              backgroundColor: '#6b7280',
              color: '#f9fafb',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
            }}
            title="Unpin all nodes"
          >
            Unpin All
          </button>
        )}
        <button
          onClick={onToggleAutoRefresh}
          style={{
            padding: '6px 12px',
            backgroundColor: autoRefresh ? '#3b82f6' : '#374151',
            color: '#f9fafb',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          Auto: {autoRefresh ? 'ON' : 'OFF'}
        </button>
        <button
          onClick={onManualRefresh}
          disabled={isRefreshing}
          style={{
            padding: '6px 12px',
            backgroundColor: '#3b82f6',
            color: '#f9fafb',
            border: 'none',
            borderRadius: '4px',
            cursor: isRefreshing ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            opacity: isRefreshing ? 0.6 : 1,
          }}
        >
          Refresh
        </button>
      </div>
    </div>
  );
}
