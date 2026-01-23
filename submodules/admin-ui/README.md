# Admin UI

**Purpose**: React-based admin UI for visualizing Coralie SFU cluster graph.

**Scope**: D3.js force-directed graph visualization with node/edge inspector and traffic flow overlay (reserved).

**If you are an AI agent**: This is a frontend application. Keep components small, use TypeScript strictly, and follow React best practices.

## Status

✅ **Functional**

- ✅ D3 force-directed graph with zoom/pan
- ✅ Node visualization (service-type shapes/colors)
- ✅ Edge visualization (labeled arrow lines)
- ✅ Inspector panel for node/edge details
- ✅ Auto-refresh polling (2s interval)
- ✅ FlowLayer component (placeholder for future traffic visualization)

## Features

### Graph Visualization

- **Force-directed layout**: D3.js simulation with drag support
- **Zoom/Pan**: Mouse wheel zoom, drag to pan
- **Node rendering**:
  - Service-type specific shapes (circle, square, diamond, hexagon)
  - Service-type specific colors
  - Node ID suffix display
  - Status colors (healthy=green, stale=gray)
  - Hover and selection highlighting
- **Edge rendering**:
  - Labeled arrow lines
  - Edge kind labels (subscribes, forwards, etc.)
  - Connected edge highlighting on hover
  - Opacity based on selection/hover state

### Inspector Panel

- **Node details**: Shows ID, service type, version, addresses, node ID, raw JSON
- **Edge details**: Shows ID, kind, from/to nodes, metadata (room_id, epoch), raw JSON
- **Right side panel**: Fixed position, scrollable

### Auto-Refresh

- Polls `/api/v1/graph` every 2 seconds when enabled
- Manual refresh button
- Loading state indication

### Traffic Flow Overlay

**Note**: Traffic visualization will be added as overlay using `flows[]` array from the graph API. The `FlowLayer` component is currently a placeholder that renders nothing when flows are empty.

**Critical**: Traffic flows are overlays on topology, not topology themselves. UI must never compute or aggregate traffic metrics. All traffic metrics must originate from Admin API.

Future implementation will:
- Animate flows along edges
- Show bitrate/jitter/loss as visual indicators
- Use severity colors (green/yellow/red) from Admin API

See [`docs/control-plane/traffic-flow.md`](../../docs/control-plane/traffic-flow.md) for the TrafficFlow schema and aggregation rules.

## Development

### Prerequisites

- Node.js 18+
- npm or yarn

### Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The UI will be available at `http://localhost:3000`.

### Configuration

Set environment variables (or create `.env.local`):

```bash
# Admin API base URL
VITE_ADMIN_API_BASE=http://localhost:8090
```

### Building

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## Testing

### Unit Tests

```bash
# Run unit tests
npm test

# Run tests with UI
npm run test:ui
```

Unit tests cover graph utility functions (colors, shapes, labels, connected edges).

### Manual Testing

1. **Start Admin API**:
   ```bash
   cd ../admin-api
   export ADMIN_USE_MOCK_GRAPH=1
   go run cmd/admin-api/main.go
   ```

2. **Start Admin UI**:
   ```bash
   npm run dev
   ```

3. **Expected interactions**:
   - Graph displays nodes and edges from mock data
   - Click node → inspector shows node details
   - Click edge → inspector shows edge details
   - Hover node → connected edges highlight
   - Drag node → node moves in graph
   - Scroll to zoom, drag background to pan
   - Toggle auto-refresh → polling starts/stops
   - Click refresh button → manual graph update

## Architecture

### Components

- **App**: Main orchestrator, handles graph fetching and state
- **GraphView**: D3 force-directed graph rendering
- **FlowLayer**: Placeholder for traffic flow overlay
- **Inspector**: Right side panel for node/edge details

### Utilities

- **config**: Environment variable configuration
- **graph**: Graph helper functions (colors, shapes, labels, connected edges)

### Types

- **graph**: TypeScript types for Graph, Node, Edge, TrafficFlow

## Related Documentation

- **[Admin API README](../admin-api/README.md)** - Admin API service
- **[Admin Documentation](../../docs/admin.md)** - Admin system architecture
