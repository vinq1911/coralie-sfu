# Coralie SFU UI Kit

**Purpose**: SVG-based UI components and icons following Coralie SFU brand guidelines.

**Scope**: Provides reusable SVG components for buttons, status indicators, cards, and service icons.

**If you are an AI agent**: When creating UI components, reference these SVGs for style consistency. Always use rounded corners, filled icons, and the coral/teal color palette. Never use sharp angles or thin line icons.

## Components

### Using Components

The `components.svg` file contains labeled groups for common UI elements:

- **Buttons**: Primary (coral), Secondary (teal), Ghost, Destructive
- **Status Pills**: OK (green), Warning (yellow), Error (coral), Info (blue)
- **Cards/Panels**: Light and dark variants
- **Toggles/Switches**: On/off states
- **Badges**: Service type badges (edge/core/relay/broadcast/admin)

### Using Icons

The `icons.svg` file contains a sprite sheet with:

- **Service icons**: edgegate, polycore, edgerelay, edgepop, streamcaster, roomdirectory
- **Concept icons**: room, participant, program, epoch, rtp, webrtc, rtmp, metrics

### Import Methods

#### Method 1: Inline SVG (Recommended)

```html
<svg class="icon">
  <use href="icons.svg#icon-polycore"></use>
</svg>
```

#### Method 2: CSS Background

```css
.icon-polycore {
  background-image: url('icons.svg#icon-polycore');
  background-size: 24px 24px;
}
```

#### Method 3: Copy SVG Code

Extract the `<g>` element from the sprite and inline it.

## Sizing Rules

- **Icons**: Default 24×24px, scale to 16px (small) or 32px (large)
- **Buttons**: Minimum 44×44px touch target
- **Status Pills**: Height 24px, padding 8px horizontal
- **Cards**: Border radius 12px (lg), padding 16px

## Stroke Rules

- **Icons**: 2px stroke width, rounded caps
- **Components**: 1px borders, rounded corners
- **Never**: Thin (<1px) or sharp strokes

## Color Usage

- Use CSS variables from `../tokens/coralie.css`
- Primary actions: `var(--coralie-coral-500)`
- Secondary actions: `var(--coralie-teal-500)`
- Status: Use semantic colors (success/warning/error/info)

## Accessibility

- Icons must have `aria-label` or text alternative
- Interactive elements must have focus states
- Maintain 3:1 contrast ratio for UI elements
