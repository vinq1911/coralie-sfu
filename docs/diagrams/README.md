# Coralie SFU Diagrams

**Purpose**: Version-controlled architecture diagrams using Mermaid as the source of truth.

**Scope**: Contains Mermaid (`.mmd`) source files for system architecture and component interactions.

**If you are an AI agent**: When updating diagrams, edit the `.mmd` files directly. Do not modify rendered SVGs.
   Keep diagrams accurate to current implementation. Add new diagrams here when documenting new components.

## Diagram Sources

All diagrams are stored as Mermaid (`.mmd`) files in this directory:

- **`architecture.mmd`**: High-level system architecture showing all services, groupings, and communication protocols
- **`room-lifecycle.mmd`**: Room ownership lifecycle, epoch management, and failover scenarios

## Source of Truth

**The `.mmd` files are the canonical source of truth.** Rendered SVGs/PNGs are optional and can be regenerated at any time.

## Rendering Diagrams

### Option 1: Node.js (npx, no installation)

```bash
# Render single diagram
npx @mermaid-js/mermaid-cli -i docs/diagrams/architecture.mmd -o docs/diagrams/rendered/architecture.svg

# Render all diagrams
for file in docs/diagrams/*.mmd; do
  npx @mermaid-js/mermaid-cli -i "$file" -o "docs/diagrams/rendered/$(basename "$file" .mmd).svg"
done
```

### Option 2: Docker (no Node.js required)

```bash
# Render single diagram
docker run --rm -v "$(pwd):/data" minlag/mermaid-cli -i /data/docs/diagrams/architecture.mmd -o /data/docs/diagrams/rendered/architecture.svg

# Render all diagrams
docker run --rm -v "$(pwd):/data" minlag/mermaid-cli \
  -i /data/docs/diagrams/architecture.mmd -o /data/docs/diagrams/rendered/architecture.svg \
  -i /data/docs/diagrams/room-lifecycle.mmd -o /data/docs/diagrams/rendered/room-lifecycle.svg
```

### Option 3: Makefile (if available)

```bash
make diagrams
```

## Importing into Miro/draw.io

1. **Render to SVG** using one of the methods above
2. **Miro**: 
   - Go to Insert → Image → Upload
   - Select the rendered SVG file
   - SVG will be imported as a vector graphic (editable)
3. **draw.io**:
   - File → Import from → Device
   - Select the rendered SVG file
   - SVG will be imported as a vector graphic

## Rendered Output

Rendered diagrams (if generated) are stored in `docs/diagrams/rendered/`.

**Recommendation**: Do not commit rendered SVGs to git. The `.mmd` sources are sufficient, and SVGs can be regenerated on demand. If you need to commit rendered files for documentation sites, add them to `.gitignore` and document the exception.

## Editing Diagrams

1. Edit the `.mmd` file directly
2. Test locally using Mermaid Live Editor: https://mermaid.live/
3. Render to SVG for import into other tools
4. Commit the `.mmd` file (source of truth)

## Diagram Guidelines

- **Media plane**: Use solid arrows (`-->`)
- **Control plane**: Use dashed arrows (`-.->`)
- **Label arrows**: Include protocol names (WebRTC, gRPC, HTTP JSON, RTP/RTCP UDP, RTMP)
- **Grouping**: Use `subgraph` for logical service groupings
- **Styling**: Use consistent colors per service type (see `architecture.mmd` for examples)
