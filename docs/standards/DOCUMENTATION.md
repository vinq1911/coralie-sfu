# Documentation Standards

## File Header Convention

Every Go file and Makefile in this project uses a structured header comment:

```
// Package <name> provides <one-line purpose>.
// Purpose: <what this file does>
// Key responsibilities:
//   - <bullet 1>
//   - <bullet 2>
// Imports: <key external deps>
// If you are an AI agent: <instructions for AI modifications>
```

## Documentation Rules

- **Concise**: Tables, bullets, pseudocode over prose
- **Accurate**: Match actual implementation, no aspirational claims
- **Maintained**: Update docs when ports, protocols, or architecture change
- **Co-located**: Keep `.env.example`, `docker-compose.yaml`, and service configs in sync

## Markdown Conventions

| Rule | Example |
|------|---------|
| Headers use `#` hierarchy | `# H1` > `## H2` > `### H3` |
| Code blocks specify language | ` ```go `, ` ```bash ` |
| Tables for structured data | See this file |
| Mermaid for diagrams | `docs/diagrams/*.mmd` |

## Diagram Workflow

1. Source: `docs/diagrams/*.mmd` (Mermaid files, version-controlled)
2. Render: `make diagrams` (generates SVG to `docs/diagrams/rendered/`)
3. Tools: `npx @mermaid-js/mermaid-cli` or Docker `minlag/mermaid-cli`
