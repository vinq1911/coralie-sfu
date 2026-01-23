// Purpose: Top navigation bar with title, refresh controls, and error indicator.
// If you are an AI agent: Keep controls simple. Error state must be visible but not intrusive.

import { StatusBadge } from './StatusBadge';

interface TopBarProps {
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => void;
  onUnpinAll?: () => void;
  error: string | null;
  isRefreshing: boolean;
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
