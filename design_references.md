# SitePilot AI — Design References (`design_references.md`)

## 1. Reference Products Studied
- **Linear** (`https://linear.app`) — Hairline 1px borders, restrained cobalt/indigo focus accents, crisp typographic hierarchy, minimal decorative noise.
- **Vercel** (`https://vercel.com`) — Geist Sans + Geist Mono pairing, tabular numeric alignment, clean developer-trust status badges.
- **Checkly** (`https://www.checklyhq.com`) — Clear synthetic browser check timelines, failure screenshot framing, concise developer landing hero.
- **BrowserStack** (`https://www.browserstack.com`) — Clear Desktop/Tablet/Mobile viewport comparison matrices.
- **Sentry** (`https://sentry.io`) — Explicit error categorization, filterable issue triage, expected vs actual evidence framing.
- **Better Stack** (`https://betterstack.com`) — High-contrast dark monitoring accents paired with readable light workspaces.
- **PostHog** (`https://posthog.com`), **Supabase** (`https://supabase.com`), and **Dribbble** developer SaaS dashboard inspirations — Purposeful module-specific empty states and clean sidebar navigation groups.

> **Dribbble & Reference Screenshots Note:** External Dribbble gallery browsing/downloading was not used to capture third-party screenshots; all visual verification screenshots in this project are genuine captures of SitePilot AI's own deployed pages.

## 2. Design Observations & Adoption Decisions
- **Adopted:**
  - Deep Ink Navy (`#101828`) persistent sidebar paired with clean `#F4F7FC` / `#FFFFFF` Light content surfaces and `#090F1D` / `#10192E` Dark surfaces.
  - Geist Sans for UI prose + Geist Mono (`tabular-nums`) for telemetry, timings, viewport dimensions, and health scores.
  - Explicit separation of Browser/Runtime Errors, Failed Assertions/Interactions, and Quality Findings.
  - Concise homepage leading directly to `/sample-report` and `/platform`, keeping technical architecture details on dedicated routes.
- **Not Adopted:**
  - Fabricated customer logos, invented uptime/SLA badges, dark-only interfaces without Light mode, or generic decorative gradients/sparkles.
