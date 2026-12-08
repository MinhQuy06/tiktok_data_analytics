# DESIGN.md — TikTok Intel Visual System

## Mode & Direction
- **Primary Mode:** Operate (`apps/web` analytical dashboard for TikTok Shop sellers, affiliates, and agencies)
- **Layout Architecture:** Fixed dark carbon navigation rail (`#101614`, `256px` on `lg+`) paired with a warm-stone daylight workspace (`#f4f5f2`) and crisp hairline-bordered white panels (`#ffffff`, `1px solid #e1e4de`).

## Color Tokens
- `--surface-canvas`: `#f4f5f2`
- `--surface-panel`: `#ffffff`
- `--surface-rail`: `#101614`
- `--surface-subtle`: `#eceee9`
- `--ink-primary`: `#111715`
- `--ink-secondary`: `#4e5955`
- `--ink-muted`: `#76817d`
- `--accent-jade`: `#0d7a6f` (primary actions, verified status, positive trend charts)
- `--accent-jade-soft`: `#e6f4f2`
- `--border-hairline`: `#e1e4de`

## Typography
- **UI & Headings:** `Be Vietnam Pro` (clean Vietnamese diacritics, restrained scale)
- **Tabular Data & Codes:** `JetBrains Mono` (`font-variant-numeric: tabular-nums` via `.num-tabular`, strictly for numbers, currency, dates, and cache/verification codes)

## UI Rules
- Single elevation rule: `1px` hairline borders, no stacked card shadows.
- No eyebrow kickers above headings, no emoji icons (`lucide-vue-next` only), no generic equal-card marketing grids on operational screens.
- Every revenue figure carries explicit `"Ước tính"` disclosure and update timestamp; unverified Media Kits hide revenue behind privacy lock until Bio verification passes.
