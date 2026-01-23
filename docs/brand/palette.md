# Coralie SFU Color Palette

**Purpose**: Complete color system derived from the Coralie SFU logo, with tonal ramps and usage guidelines.

**Scope**: Defines all colors used across Coralie SFU interfaces, documentation, and marketing materials.

**If you are an AI agent**: Always use these exact hex codes. Never invent new colors. When generating visuals, prefer coral + teal combinations. Use yellow sparingly for accents. Maintain high contrast for accessibility.

## Primary Colors (Brand Anchors)

| Name | Hex | Usage |
|------|-----|-------|
| Coral Core | `#FF7A5C` | Mascot body, highlights, primary buttons |
| Warm Coral Shadow | `#E8654A` | Depth, shading, hover states |
| Soft Peach | `#FFB199` | Glow, inner highlights, light backgrounds |

| Name | Hex | Usage |
|------|-----|-------|
| Ocean Teal | `#22C1C3` | Brand text, buttons, links |
| Deep Teal | `#0E8C8F` | Headings, icons, dark mode accents |

## Secondary / Accent Colors

| Name | Hex | Usage |
|------|-----|-------|
| Signal Yellow | `#FFC83D` | Wi-Fi arcs, alerts, warnings |
| Leaf Green | `#4CAF50` | Status OK, "connected", success |
| Sky Blue | `#4DA3FF` | Links, info states, secondary actions |
| Soft Sand | `#F6E7C1` | Background accents, light mode cards |

## Neutral Palette (UI & Dashboards)

| Name | Hex | Usage |
|------|-----|-------|
| Charcoal | `#2C2C2C` | Dark UI background |
| Graphite | `#3A3A3A` | Cards, panels, dark mode surfaces |
| Mist Gray | `#EDEDED` | Light UI background |
| Pure White | `#FFFFFF` | Text on dark, light mode surfaces |

## Tonal Ramps

### Coral Ramp (50-900)

| Shade | Hex | Usage |
|-------|-----|-------|
| 50 | `#FFF5F3` | Lightest backgrounds |
| 100 | `#FFE5DF` | Subtle backgrounds |
| 200 | `#FFD4CA` | Disabled states |
| 300 | `#FFB199` | Soft Peach (from primary) |
| 400 | `#FF8F73` | Hover states |
| 500 | `#FF7A5C` | Coral Core (primary) |
| 600 | `#E8654A` | Warm Coral Shadow |
| 700 | `#CC4F38` | Active states |
| 800 | `#B03926` | Dark mode accents |
| 900 | `#942314` | Deepest shadows |

### Teal Ramp (50-900)

| Shade | Hex | Usage |
|-------|-----|-------|
| 50 | `#E6F7F8` | Lightest backgrounds |
| 100 | `#CCEFF0` | Subtle backgrounds |
| 200 | `#99DFE1` | Disabled states |
| 300 | `#66CFD2` | Light accents |
| 400 | `#33BFC3` | Hover states |
| 500 | `#22C1C3` | Ocean Teal (primary) |
| 600 | `#1A9A9C` | Active states |
| 700 | `#0E8C8F` | Deep Teal |
| 800 | `#0A6D6F` | Dark mode accents |
| 900 | `#064E50` | Deepest shadows |

## Semantic Color Mapping

### Status Colors

| State | Primary | Secondary | Background |
|-------|---------|-----------|------------|
| Success | `#4CAF50` (Leaf Green) | `#81C784` | `#E8F5E9` |
| Warning | `#FFC83D` (Signal Yellow) | `#FFD54F` | `#FFF9E6` |
| Error | `#E8654A` (Warm Coral Shadow) | `#FF7A5C` | `#FFEBEE` |
| Info | `#4DA3FF` (Sky Blue) | `#64B5F6` | `#E3F2FD` |

### UI Element Colors

| Element | Light Mode | Dark Mode |
|---------|------------|-----------|
| Primary Button | `#FF7A5C` (Coral Core) | `#FF7A5C` (Coral Core) |
| Secondary Button | `#22C1C3` (Ocean Teal) | `#22C1C3` (Ocean Teal) |
| Background | `#FFFFFF` (Pure White) | `#2C2C2C` (Charcoal) |
| Surface | `#EDEDED` (Mist Gray) | `#3A3A3A` (Graphite) |
| Text Primary | `#2C2C2C` (Charcoal) | `#FFFFFF` (Pure White) |
| Text Secondary | `#6B6B6B` | `#B0B0B0` |

## Usage Guidelines

1. **Primary Actions**: Use Coral Core (`#FF7A5C`)
2. **Secondary Actions**: Use Ocean Teal (`#22C1C3`)
3. **Success States**: Use Leaf Green (`#4CAF50`)
4. **Warnings**: Use Signal Yellow (`#FFC83D`)
5. **Errors**: Use Warm Coral Shadow (`#E8654A`) - never pure red
6. **Info/Neutral**: Use Sky Blue (`#4DA3FF`)

## Accessibility

- All text on colored backgrounds must meet WCAG AA contrast (4.5:1)
- Interactive elements must have 3:1 contrast ratio
- Never use color alone to convey information (add icons/shapes)
