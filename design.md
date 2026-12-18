# SitePilot AI — Design System (`design.md`)

> **Google Stitch Availability Note:** Google Stitch is not connected or available as a tool in this environment. This design system was authored directly from our product requirements and competitor benchmark inspection (`design_references.md`).

## 1. Color System

### Brand & Accent Tokens
- **Deep Ink Navy:** `#101828` (Primary sidebar, dark hero band, high-contrast brand panels)
- **Midnight Blue:** `#172554` (Active dark nav states, secondary brand surfaces)
- **Electric Cobalt (Primary Accent):** `#315BDB` (Light hover `#244BC5`; Dark primary `#4F77F2`)
- **Cyan Telemetry Accent:** `#0891B2` (Light) / `#22D3EE` (Dark & active sidebar icons)

### Light Theme Surfaces & Text
- **Page Canvas:** `#F4F7FC`
- **Card / Surface:** `#FFFFFF`
- **Border Hairline:** `#DFE6F2`
- **Primary Text:** `#172033` / Headings `#101828`
- **Secondary Text:** `#526078` (WCAG AA compliant on `#FFFFFF` and `#F4F7FC`)

### Dark Theme Surfaces & Text
- **Page Canvas:** `#090F1D`
- **Card / Surface:** `#10192E`
- **Border Hairline:** `#1E2D4D`
- **Primary Text:** `#E2E8F4` / Headings `#FFFFFF`
- **Secondary Text:** `#98A2B3`

### Semantic Status Colors
- **Success:** Emerald (`emerald-600` / `emerald-400`)
- **Warning:** Amber (`amber-500` / `amber-400`)
- **Error / Critical:** Rose (`rose-600` / `rose-400`)

## 2. Typography
- **UI Sans:** `Geist` (`--font-sans`), weights `400`, `500`, `600`, `700`
- **Technical Mono:** `Geist_Mono` (`--font-mono`), weights `400`, `500`, `600` with `tabular-nums` for scores, durations, pixels, and timestamps
- **Scale:**
  - Hero H1: `text-3xl sm:text-5xl font-bold tracking-tight`
  - Page H1: `text-2xl font-bold tracking-tight`
  - Section H2: `text-sm` to `text-lg font-semibold`
  - Body: `text-sm` (`14px`) / Metadata & labels: `text-xs` (`12px`) and `text-[11px]` mono uppercase eyebrows

## 3. Layout, Spacing, Radii & Motion
- **Shell:** Persistent `256px` (collapsible to `68px`) Deep Ink Navy sidebar on desktop + slide-over drawer on mobile; sticky `60px` topbar with breadcrumbs, theme switcher (`Light` / `Dark` / `System`), and single primary `+ New Audit` CTA (`max-w-[1400px]` workspace container).
- **Scoring Formula:** Base `100`, minus runtime/assertion penalties (`CRITICAL -25`, `HIGH -15`, `MEDIUM -8`, `LOW -3`), failed step ratio (`up to -20`), incomplete coverage (`-12` per skipped flow, `-15` per failed flow, `-5` unchecked links), responsive (`-5` overflow, `-4` per failed viewport, `-4` broken images), SEO (`-2` missing meta description, `-2` missing canonical, `-4` missing H1, `-2` invalid heading order), accessibility (`-2` missing `html lang`, `-4` missing alt, `-4` unlabeled buttons/inputs), and Web Vitals (`-4`/`-8` LCP, `-4`/`-8` CLS). Averages include only `COMPLETED` runs.
- **Radii:** `rounded-xl` (`12px`) for major cards/panels, `rounded-lg` (`8px`) for nested cards, `rounded-md` (`6px`) for inputs, buttons, and nav items.
- **Motion:** `MotionConfig reducedMotion="user"` with crisp cubic-bezier `[0.22, 1, 0.36, 1]` transitions (`160ms–220ms`) and no decorative floating loops.
