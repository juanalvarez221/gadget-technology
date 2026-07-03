# Design System — Gadget Technology

<!-- Captured from existing tokens + craft layer dials -->

## Brand Logo

| Asset | Path | Notes |
|-------|------|-------|
| Logo oficial | `public/gadget-logo.png` | Inspector + wordmark GADGET / TECHNOLOGY, 1024×1024 |

**Lectura de marca:** personaje inspector con gadgets reales (GPU, laptop, linterna amarilla). El amarillo del wordmark "GADGET" calza con `--gt-yellow`. La UI dark premium complementa el logo; no compite con él (sin duplicar wordmark en header).

**Uso:** `GadgetLogo` en header (priority) y footer. No escalar con filtros ni recortar el personaje en nav.

## Theme

Dark premium, committed color strategy. Body background drenched in near-black (#080809) with grid blueprint amarillo ultra-sutil. Una sola superficie oscura de punta a punta; sin secciones que inviertan a light mode.

## Color Palette

| Token | Hex | Role |
|-------|-----|------|
| `--gt-bg` | `#080809` | Page background |
| `--gt-surface` | `#0F0F11` | Cards, panels |
| `--gt-surface-elevated` | `#16161A` | Elevated surfaces |
| `--gt-yellow` | `#F5C400` | Primary accent — CTAs, precios, señales |
| `--gt-yellow-hover` | `#FFCF00` | Hover accent |
| `--gt-text-primary` | `#EFEFEF` | Headlines, body |
| `--gt-text-secondary` | `#9A9AA6` | Secondary (aclara #8A8A96 si contraste falla) |
| `--gt-text-muted` | `#4A4A55` | Tertiary |
| `--gt-success` | `#22C55E` | Badge "ANALIZADO" |
| `--gt-error` | `#EF4444` | Errors |
| `--gt-grid-line` | `rgba(245,196,0,0.03)` | Blueprint grid |

**Rules:** Nunca fondo amarillo en secciones completas. Sin azul/violeta como acento.

## Typography

| Role | Family | Weight | Usage |
|------|--------|--------|-------|
| Display | Syne | 800 | H1, hero, section headlines |
| Body | Inter | 400–700 | Párrafos, UI copy |
| Data | JetBrains Mono | 500–700 | Precios, specs, counters |

Contraste tipográfico 4/5: headline tectónico vs subtítulo más ligero. Display visible en scroll, no solo en hero.

## Layout & Spacing

- Max width: `max-w-7xl` / 1400px
- Section gaps: 80px–120px (`py-20`–`py-28`)
- Breakpoints: 375, 768, 1280, 1440
- Hero: `min-h-[100dvh]`, split asimétrico, max 4 elementos de texto
- Grid over flex-math; bento con conteo exacto de celdas

## Components

- **Buttons:** variar formas (no pill everywhere); `:active scale(0.97)`; focus ring amarillo
- **Spec chips:** JetBrains Mono en contenedor técnico, formato "RAM: 16GB DDR5"
- **Cards:** respiración generosa; sin nested cards
- **Badges:** "ANALIZADO" en verde intencional

## Motion

Craft dials: `MOTION_INTENSITY 4/5`, `VISUAL_DENSITY 3/5`, `TYPOGRAPHY_CONTRAST 4/5`, `COLOR_BOLDNESS 3/5`

| Property | Value |
|----------|-------|
| Ease-out | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Ease-in-out | `cubic-bezier(0.77, 0, 0.175, 1)` |
| Drawer | `cubic-bezier(0.32, 0.72, 0, 1)` |
| UI max duration | 300ms |
| Hero entrance | hasta 600ms |
| Stagger | 30–80ms (50 cards cat, 60 products, 40 advisor) |

CSS puro: marquee Trust Banner, scan line hero, grid fondo. JS: counters dinámicos. Springs (stiffness 100, damping 10): hero visual panel solamente.

## Corner Radius

Single system: `--radius: 0.875rem` (14px). Buttons pueden variar forma pero respetar escala documentada.

## Z-Index Scale

nav sticky → modal backdrop → modal → toast → tooltip (documentado en constants, no z-9999 arbitrario)
