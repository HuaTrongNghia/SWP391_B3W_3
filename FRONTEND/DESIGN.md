---
version: alpha
name: HorseTrack V2 — Equine Kinetic Glass
description: >-
  Spatial 2026 UI design system combining Floating Obsidian Docks, Atmospheric
  Frosted Glass Bento Grids, Kinetic Emerald & Champagne Gold energy gradients,
  3D perspective card depth, and smooth 60fps micro-interactions.
---

# HorseTrack Design System — Equine Kinetic Glass (V2)

Synced with Google Stitch Project `2133773797302557247` (`assets/932752318f4a48b6bfe90d6f2250d21c`).

## 1. Visual Theme & Atmosphere

HorseTrack V2 replaces traditional flat admin boxes with a luminous spatial
workspace:
- **Luminous Mist Aura Canvas**: Soft mist base (`#EEF2F0`) layered with
  diffused radial emerald and champagne ambient glows.
- **Floating Obsidian Dock & Hero Bento**: Detached `22px`-rounded dark
  carbon-pine dock (`#0B1311` -> `#152E25`) and Obsidian-Emerald page hero
  banners that establish immediate visual hierarchy.
- **Frosted Ivory Glass Bento**: Translucent white panels (`rgba(255,255,255,0.82)`)
  with `backdrop-filter: saturate(1.4) blur(20px)`, crisp specular white borders,
  and whisper-soft multi-layered ambient shadows.
- **Preserved Domain Visuals**: Retains the interactive 2D Equine Injury Map
  (`/horse-injury-map.svg`) and dual-axis real-time Heart-Rate & Speed cubic
  spline SVG chart (`LiveHrChart`), elevated inside frosted glass Bento frames.

## 2. Colors

```yaml
colors:
  primary: "#006C49"
  primary-hover: "#005236"
  primary-light: "#10B981"
  primary-soft: "#E2F7EE"
  accent: "#D9A441"
  accent-ink: "#8A5D12"
  accent-soft: "#FDF4E3"
  obsidian: "#0B1311"
  obsidian-card: "#12241E"
  emerald-bright: "#34D399"
  champagne: "#E5B869"
  foreground: "#0F1715"
  muted: "#556660"
  subtle: "#7F918B"
  border: "#DCE5E0"
  border-strong: "#BCCAC2"
  bg: "#EEF2F0"
  surface: "#FFFFFF"
  surface-subtle: "#F5F8F6"
  on-primary: "#FFFFFF"
  danger: "#E11D48"
  danger-ink: "#BE123C"
  danger-soft: "#FFE4E8"
  danger-line: "#FECDD6"
  warning: "#D97706"
  warning-ink: "#9A4A0B"
  warning-soft: "#FEF3C7"
  warning-line: "#FDE68A"
  success: "#059669"
  success-ink: "#065F46"
  success-soft: "#D1FAE5"
  info: "#2563EB"
  info-ink: "#1D4ED8"
  info-soft: "#DBEAFE"
  purple: "#7C3AED"
```

## 3. Typography

Strictly **2 font families**:
1. **Be Vietnam Pro**: All UI controls, forms, Bento cards, and tables with
   `font-variant-numeric: tabular-nums` on VND amounts, BPM, km/h, and KPIs.
2. **Oswald**: Monumental display headlines on Landing and showcase titles.

```yaml
typography:
  display:
    fontFamily: Oswald
    fontSize: 56px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: 0.03em
  page-title:
    fontFamily: Be Vietnam Pro
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.02em
  section-heading:
    fontFamily: Be Vietnam Pro
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: -0.01em
  body:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
```

## 4. Spacing, Radius & Motion

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  3xl: 40px
rounded:
  sm: 8px
  md: 12px
  lg: 20px
  xl: 24px
  full: 999px
motion:
  fast:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  spring:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```
