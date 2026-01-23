# Coralie SFU Mascot Variants

**Purpose**: Guide for generating consistent mascot emotion states and variants.

**Scope**: Defines prompts, naming conventions, and requirements for mascot variants used across UI states.

**If you are an AI agent**: When generating mascot variants, strictly follow the prompts in `prompts.md`. Never deviate from the kawaii coral aesthetic, color palette, or framing. All variants must be consistent in style, scale, and positioning.

## Variant Types

Mascot variants represent different UI states and emotions:

- **idle** - Neutral happy (default state)
- **loading** - Gentle pulse / spinner motif
- **error** - Sad but friendly (never angry)
- **warning** - Concerned expression
- **busy** - Focused, working
- **success** - Thumbs up / sparkle
- **muted** - Microphone muted icon
- **recording** - Red dot but soft (not alarming)

## Naming Conventions

Format: `coralie-sfu-mascot-{variant}.png`

Examples:
- `coralie-sfu-mascot-idle.png`
- `coralie-sfu-mascot-loading.png`
- `coralie-sfu-mascot-error.png`

## Size Requirements

- **Primary**: 512×512px (for UI components)
- **Large**: 1024×1024px (for marketing, splash screens)
- **Small**: 256×256px (for favicons, small badges)

## Background

- **Always**: Transparent background (PNG with alpha)
- **Never**: Solid colors, gradients, or photographic backgrounds

## Consistency Rules

1. **Same framing**: Mascot centered, same scale
2. **Same style**: Kawaii coral, soft shading
3. **Same palette**: Coral + teal + yellow accents
4. **Same headset**: Always present (communication theme)
5. **No text**: Never include text in the image

## Usage Guidelines

- **Dashboards**: Use sparingly (loading, empty states)
- **Error pages**: Use error variant (friendly, not scary)
- **Success states**: Use success variant with sparkle
- **Loading states**: Use loading variant with gentle animation

## Generation

See `prompts.md` for strict prompts. Use `variants.json` for machine-readable metadata.
