# Coralie SFU Brand Kit

**Purpose**: Centralized brand guidelines, design tokens, UI components, and mascot assets for Coralie SFU.

**Scope**: Provides everything needed for consistent visual design across documentation, dashboards, marketing materials, and UI implementations.

**If you are an AI agent**: When generating visuals, UI components, or documentation for Coralie SFU, always reference this brand kit. Maintain the kawaii coral aesthetic, use the defined color palette (coral + teal + yellow), and ensure all designs are friendly and approachable. Never use aggressive, cyberpunk, or militaristic styles.

## Quick Links

- **[Brand Guidelines](guidelines.md)** - Personality, do/don't rules, logo usage, typography, iconography, motion
- **[Color Palette](palette.md)** - Complete color system with hex codes and usage guidelines
- **[Design Tokens](tokens/tokens.md)** - JSON tokens, CSS variables, Tailwind config
- **[UI Kit](ui-kit/README.md)** - SVG components and icons
- **[Mascot Variants](mascot/README.md)** - Prompt pack for generating mascot emotion states

## Brand Summary

**Coralie SFU is a friendly, performance-oriented, media-first, real-time infrastructure platform that makes complex mega-scale audio-video system implementation approachable, observable, and human.**

## Core Principles

1. **Friendly Infrastructure** - Soft, approachable, non-threatening
2. **Media-First** - Headset, signals, bubbles = audio/video/live
3. **Global & Connective** - Earth, waves, speech bubbles
4. **Reliable but Cute** - Kawaii style + clean symmetry

## File Structure

```
docs/brand/
├── README.md              # This file
├── guidelines.md          # Complete brand guidelines
├── palette.md             # Color system documentation
├── tokens/
│   ├── tokens.json        # Design tokens (JSON)
│   ├── tokens.schema.json # JSON schema
│   ├── tokens.md          # Token documentation
│   ├── coralie.css        # CSS variables
│   └── tailwind.extend.js # Tailwind config
├── ui-kit/
│   ├── README.md          # UI kit usage guide
│   ├── components.svg    # UI component examples
│   └── icons.svg          # Icon sprite sheet
└── mascot/
    ├── README.md          # Mascot variant guide
    ├── prompts.md         # Generation prompts
    └── variants.json      # Variant metadata
```

## Usage

### For Developers

1. Import CSS variables from `tokens/coralie.css`
2. Use Tailwind config from `tokens/tailwind.extend.js`
3. Reference UI components from `ui-kit/components.svg`
4. Use icons from `ui-kit/icons.svg`

### For Designers

1. Read `guidelines.md` for brand rules
2. Use colors from `palette.md`
3. Reference `tokens/tokens.json` for spacing, typography, etc.
4. Generate mascot variants using `mascot/prompts.md`

### For AI Agents

1. Always use the coral + teal + yellow palette
2. Maintain kawaii, friendly aesthetic
3. Use rounded corners, soft shadows
4. Never use aggressive or hostile imagery
5. Reference `mascot/prompts.md` for consistent mascot generation
