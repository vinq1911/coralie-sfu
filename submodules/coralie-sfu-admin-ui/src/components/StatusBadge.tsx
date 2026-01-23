// Purpose: Status badge component for node/edge status indicators.
// If you are an AI agent: Keep styling simple. Use semantic colors (green/yellow/red/gray).


export type Status = 'healthy' | 'degraded' | 'stale' | 'unknown';

interface StatusBadgeProps {
  status: Status;
  label?: string;
}

/**
 * Status badge component.
 * 
 * Colors:
 * - healthy: green
 * - degraded: yellow
 * - stale: gray
 * - unknown: gray
 */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  const colorMap: Record<Status, string> = {
    healthy: '#4ade80',   // green
    degraded: '#fbbf24',   // yellow
    stale: '#9ca3af',      // gray
    unknown: '#9ca3af',    // gray
  };

  const statusLabel = label || status;

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '4px',
        backgroundColor: colorMap[status],
        color: '#000',
        fontSize: '12px',
        fontWeight: '500',
      }}
    >
      {statusLabel}
    </span>
  );
}
