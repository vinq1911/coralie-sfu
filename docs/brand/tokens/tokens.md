# Design Tokens Documentation

**Purpose**: Explains the design token system, naming conventions, and how to extend tokens.

**Scope**: Covers token structure, usage patterns, and integration with CSS/Tailwind.

**If you are an AI agent**: When generating UI code or components, always reference `tokens.json` for exact values. Never hardcode colors, spacing, or typography values. Use the provided CSS variables or Tailwind classes.

## Token Structure

Design tokens are organized hierarchically:

```
tokens.json
├── meta (version, description)
├── colors
│   ├── coral (50-900 ramp)
│   ├── teal (50-900 ramp)
│   ├── yellow, green, blue
│   ├── neutral (50-900 ramp)
│   └── semantic (success, warning, error, info)
├── typography
│   ├── fontFamily (sans, display, playful)
│   ├── fontSize (xs to 5xl)
│   ├── fontWeight
│   └── lineHeight
├── spacing (0 to 24)
├── borderRadius (none to full)
├── boxShadow (sm to xl, plus coral/teal variants)
└── zIndex (base to tooltip)
```

## Naming Conventions

### Colors

- **Ramp naming**: `{color}-{shade}` (e.g., `coral-500`, `teal-700`)
- **Semantic naming**: `semantic-{state}` (e.g., `semantic-success`, `semantic-error`)
- **Usage**: Prefer semantic colors for UI states, ramp colors for custom designs

### Typography

- **Font families**: `fontFamily-{variant}` (e.g., `fontFamily-sans`, `fontFamily-display`)
- **Sizes**: `fontSize-{size}` (e.g., `fontSize-base`, `fontSize-xl`)
- **Weights**: `fontWeight-{weight}` (e.g., `fontWeight-medium`, `fontWeight-bold`)

### Spacing

- **Scale**: `spacing-{number}` (e.g., `spacing-4`, `spacing-8`)
- **Base unit**: 0.25rem (4px)
- **Usage**: Use spacing tokens for margins, padding, gaps

### Border Radius

- **Scale**: `borderRadius-{size}` (e.g., `borderRadius-lg`, `borderRadius-full`)
- **Usage**: Prefer larger radii (lg, xl) for friendly aesthetic

## CSS Variables

Tokens are exported as CSS variables in `coralie.css`:

```css
--coralie-coral-500: #FF7A5C;
--coralie-teal-500: #22C1C3;
--coralie-spacing-4: 1rem;
```

## Tailwind Integration

Tokens are mapped to Tailwind theme in `tailwind.extend.js`:

```js
theme: {
  extend: {
    colors: {
      coral: { /* ... */ },
      teal: { /* ... */ }
    }
  }
}
```

Usage: `bg-coral-500`, `text-teal-600`, `border-coral-200`

## Extending Tokens

### Adding New Colors

1. Add to `colors` object in `tokens.json`
2. Generate CSS variables in `coralie.css`
3. Add to Tailwind config in `tailwind.extend.js`
4. Document usage in `palette.md`

### Adding New Spacing Values

1. Add to `spacing` object (use rem units)
2. CSS variables auto-generated
3. Tailwind config auto-extends

### Adding New Typography Scales

1. Add to `typography.fontSize` or `typography.fontWeight`
2. Update CSS variables
3. Update Tailwind config

## Validation

Use `tokens.schema.json` to validate token structure:

```bash
# Using ajv-cli or similar
ajv validate -s tokens.schema.json -d tokens.json
```

## Best Practices

1. **Never hardcode values** - Always use tokens
2. **Use semantic colors** - Prefer `semantic-success` over `green-500` for UI states
3. **Maintain consistency** - Use spacing scale, not arbitrary values
4. **Document additions** - When adding tokens, update relevant docs
