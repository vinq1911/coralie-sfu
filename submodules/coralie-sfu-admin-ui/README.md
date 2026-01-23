# Coralie SFU Admin UI

**Purpose**: Control-plane visualization for Coralie SFU cluster. Provides real-time graph visualization of service instances, relationships, and traffic flows.

**Scope**: React + TypeScript + Capacitor application with D3-based cluster graph visualization.

**If you are an AI agent**: UI never computes traffic metrics. UI never mutates cluster directly. All data comes from Admin API. Keep files small (~300 lines max). Use reusable helpers.

## Architecture Role

The Admin UI is the primary **control-plane visualization** tool for Coralie SFU. It:

- Visualizes cluster topology (nodes, edges)
- Displays traffic flow overlays (provided by Admin API)
- Enables control intents (drain/restart/rebalance) - *future*
- Supports native builds via Capacitor - *future*

**Critical Rules**:
- **UI never computes traffic metrics** - All traffic data comes from Admin API
- **UI never mutates cluster directly** - All mutations go through Admin API
- **UI never stores secrets** - Only tokens in memory (never localStorage)

## Features

- ✅ D3 force-directed cluster graph
- ✅ **Layout modes**: Cluster View (default) and Room View (filter by room)
- ✅ **Layout stability**: Node positions persist across refreshes
  - Positions keyed by `node.id` survive graph updates
  - Deterministic initial placement for new nodes (hash-based)
  - Simulation updates in-place (no recreation on refresh)
  - Pin nodes (double-click) to lock position
  - Unpin all button in TopBar
- ✅ Real-time polling (2s interval, configurable)
- ✅ Node/edge selection and details panel
- ✅ Traffic flow overlay visualization (when provided by API)
  - Color by severity (ok/warn/critical)
  - Stroke width proportional to bitrate (log scale)
  - Animated marquee effect for direction indication
  - Click to inspect flow details
- ✅ Pluggable authentication (none/static_token/forwarded)
- ✅ Capacitor-ready for native builds

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
cd submodules/coralie-sfu-admin-ui
npm install
```

### Development

```bash
# Start dev server (http://localhost:3000)
npm run dev
```

### Environment Variables

Create `.env.local` (or set in shell):

```bash
# Admin API base URL
VITE_ADMIN_API_BASE=http://localhost:8090

# Authentication mode (none | static_token | forwarded)
VITE_ADMIN_AUTH_MODE=none

# Static token (only if ADMIN_AUTH_MODE=static_token)
VITE_ADMIN_STATIC_TOKEN=your-token-here
```

### Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## Authentication Modes

### `none` (Default)

No authentication required. Ideal for local development.

```bash
VITE_ADMIN_AUTH_MODE=none
```

### `static_token`

Requires bearer token authentication.

```bash
VITE_ADMIN_AUTH_MODE=static_token
VITE_ADMIN_STATIC_TOKEN=your-secret-token
```

**Note**: Token is stored in memory only (never localStorage).

### `forwarded`

Trusts forwarded headers from reverse proxy.

```bash
VITE_ADMIN_AUTH_MODE=forwarded
```

No headers needed; reverse proxy handles auth.

See [`docs/control-plane/admin-auth.md`](../../docs/control-plane/admin-auth.md) for detailed authentication documentation.

## Capacitor Native Builds

The UI is Capacitor-ready for iOS/Android builds.

### Adding Platforms (Future)

```bash
# Add iOS platform
npm run cap:open:ios

# Add Android platform
npm run cap:open:android

# Sync web assets
npm run cap:sync
```

**Note**: Platforms are not included in this scaffold. Add them when needed.

### Capacitor Configuration

See `capacitor.config.ts` for configuration:
- App ID: `com.coralie.sfu.admin`
- App Name: `Coralie SFU Admin`
- Web-first: Works standalone without Capacitor runtime

## Layout Modes

The admin UI supports two layout modes for viewing the cluster graph:

### Cluster View (Default)

Shows the full cluster topology with all nodes, edges, and traffic flows. This is the default view and provides a complete overview of the Coralie SFU cluster.

### Room View

Filters the graph to show only nodes, edges, and flows related to a specific room. This view is useful for:

- Debugging room-specific issues
- Understanding room topology and traffic patterns
- Inspecting room ownership and epoch information

**How Room View Works**:

- **Filtering is UI-only**: No changes to Admin API contract
- **Room ID source**: Extracted from `edge.metadata.room_id` or `flow.labels.room_id`
- **Always includes**: ControlDirectory/RoomDirectory nodes (anchor)
- **Expands to include**: Connected nodes (PolyCore, EdgeRelay, EdgePop) via edges
- **Empty state**: Shows "No room topology data available yet" if no room edges exist

**Switching Modes**:

- Use the mode selector buttons in the TopBar (Cluster / Room)
- When switching to Room mode, select a room ID from the dropdown (if available) or enter manually
- Switching back to Cluster mode clears the room filter and shows the full graph
- Node positions are preserved when switching modes (layout stability)

## Project Structure

```
coralie-sfu-admin-ui/
├── src/
│   ├── api/           # Admin API client
│   │   ├── client.ts  # Graph fetching
│   │   └── auth.ts    # Auth header generation
│   ├── graph/         # D3 graph components
│   │   ├── types.ts   # TypeScript types
│   │   ├── GraphView.tsx
│   │   ├── layout.ts  # D3 force layout
│   │   └── FlowOverlay.tsx
│   ├── components/    # UI components
│   │   ├── TopBar.tsx
│   │   ├── SidePanel.tsx
│   │   └── StatusBadge.tsx
│   ├── utils/         # Utilities
│   │   └── useInterval.ts
│   ├── styles/        # CSS
│   │   └── app.css
│   ├── App.tsx        # Main app component
│   ├── main.tsx       # Entry point
│   └── env.ts         # Environment config
├── capacitor.config.ts
├── vite.config.ts
└── package.json
```

## Traffic Flow Visualization

**Critical Rules**:
- **Flows are overlays provided by Admin API**: UI only renders `flows[]` from `/api/v1/graph` response
- **UI never computes traffic metrics**: All metrics (bitrate, loss, jitter, severity) come from Admin API
- **Mock traffic is enabled server-side**: Set `ADMIN_MOCK_TRAFFIC=1` in admin-api service to generate synthetic flows

### Visual Encoding

- **Color by severity**:
  - `ok`: Green (#4ade80)
  - `warn`: Yellow (#fbbf24)
  - `critical`: Red (#ef4444)

- **Stroke width**: Proportional to `bitrate_bps` (log scale, clamped to 2-8px)

- **Direction**:
  - `forward`: Animated dash offset (marquee effect)
  - `bidirectional`: Two strokes (forward + reverse)

- **Animation**: CSS-based marquee effect, pauses when tab is hidden (Page Visibility API)

### Interaction

- **Click flow**: Opens SidePanel with TrafficFlow JSON and derived fields
- **Hover flow**: Highlights corresponding underlying edge

## Development Guidelines

### File Size

Keep files under ~300 lines (soft max). Split large components into smaller pieces.

### Reusable Helpers

Extract common logic into utility functions. Use React hooks for shared state.

### Clean Shutdown

Always cleanup:
- Abort in-flight fetch requests on unmount
- Clear intervals/timers
- Remove event listeners

### Documentation

Every file must include:
- **Purpose**: What the file does
- **If you are an AI agent**: Critical rules and constraints

## Related Documentation

- **[Admin API README](../admin-api/README.md)** - Admin API service
- **[Admin Authentication](../../docs/control-plane/admin-auth.md)** - Authentication modes
- **[Traffic Flow Schema](../../docs/control-plane/traffic-flow.md)** - TrafficFlow schema
- **[Flow Identity](../../docs/control-plane/flow-identity.md)** - Flow ID generation rules
