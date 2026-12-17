# SitePilot AI — Project Audit

**Repository:** `https://github.com/70177862-afk/sitepilot-ai` (`main`)  
**Production Web:** `https://sitepilot-ai-beta.vercel.app`  
**Production Worker:** `https://sitepilot-ai-production.up.railway.app`

| Area / Component | Status | Notes |
|---|---|---|
| Next.js App Router + TypeScript + Tailwind CSS v4 | Complete and verified | 43 routes/entries build cleanly (`next build`). |
| Neon PostgreSQL + Prisma ORM (`prisma/schema.prisma`) | Complete and verified | Pooled `DATABASE_URL` + direct `DATABASE_URL_UNPOOLED`; strict `userId` isolation on all queries. |
| Better Auth (`src/lib/auth.ts`, `src/lib/auth-origins.ts`) | Complete and verified | Email/password signup/signin/logout, HTTP-only cookies, dynamic trusted-origin validation. |
| Password Recovery Email Delivery | Missing / Not configured | No SMTP or Resend provider configured; `/login` links honestly to `/contact` instead of faking reset emails. |
| Modular AI Provider & Gemini (`src/ai/providers/gemini.ts`) | Complete and verified | `gemini-3.5-flash-lite` configured in production with Zod validation, retries, and deterministic fallback. |
| Playwright Worker (`worker/src/`) | Complete and verified | Containerized Playwright `1.66.0` on Railway; document-title assertions fixed to use `page.title()`. |
| Issue Classification (`src/lib/issue-classification.ts`) | Complete and verified | Separates Browser/Runtime Errors (`CONSOLE_ERROR`, `PAGE_ERROR`, `NETWORK_ERROR`) from Failed Assertions/Interactions (`INTERACTION_FAILURE`, `FORM_ERROR`, `BROKEN_LINK`) and Quality Findings (`RESPONSIVE`, `ACCESSIBILITY`, `SEO`, `PERFORMANCE`). |
| Live Monitoring (SSE `/api/runs/[id]/stream`) | Complete and verified | Real-time step progression, screenshot streaming, and idempotent cancellation. |
| Private Blob Storage (`src/lib/storage.ts`) | Complete and verified | Uses `PRIVATE_BLOB_STORE_ID` + Vercel OIDC (`access: "private"`) and authenticated `/api/artifacts/[...path]` proxy. |
| Exports (PDF, Markdown, JSON) | Complete and verified | PDFKit font tracing in `next.config.ts`; consistent findings and screenshots across all 3 formats. |
| Public Routes (`/`, `/platform`, `/workflow`, `/monitoring`, `/reporting`, `/sample-report`) | Complete and verified | Customer-facing homepage, anonymized `/sample-report` backed by real Neon data, unique metadata/canonicals. |
| Legal & Trust Pages (`/about`, `/contact`, `/privacy`, `/terms`) | Complete and verified | Truthful data-handling descriptions without fabricated entity/contact details or bracket placeholders. |
| SEO (`src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/seo.ts`) | Complete and verified | Crawlable public routes, `robots.txt` blocking private workspace & API paths, unique OpenGraph/Twitter tags. |
| Dashboard Modules (16 routes) | Complete and verified | Purpose-built layouts for Overview, New Audit, All Audits, Live Monitoring, Analytics, Issues, Performance, Responsive, Accessibility, SEO, Reports, History, Evidence, Settings, Profile, Security. |
| Reference `21134.455` Investigation | Investigated — Not present | Searched `src/`, `worker/`, `tests/`, and `prompt.md` for `21134` / `21134.455`; zero occurrences exist in the codebase or repository history. Not implemented or fabricated. |
