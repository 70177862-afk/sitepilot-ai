# SitePilot AI — Product Specification (`idea.md`)

## 1. Product Name
**SitePilot AI**

## 2. Problem Statement
Web teams and developers frequently rely on manual QA checklists or synthetic checks that miss layout regressions, broken interactive flows, console errors, and Web Vitals bottlenecks across real browser viewports.

## 3. Target Users
- Full-stack engineers and frontend teams validating pre-release or production web apps.
- QA engineers seeking repeatable functional verification with screenshot evidence.
- Solo founders and agencies auditing client sites for layout, SEO, performance, and accessibility issues.

## 4. Main Product Idea
SitePilot AI accepts a public target URL and optional natural-language testing instructions, inspects the live DOM using a real Chromium browser via Playwright, generates a validated step plan (using Google Gemini with deterministic fallback), executes the steps across viewports, and produces an evidence-backed report.

## 5. Core Features
- URL validation with SSRF protection (blocking localhost, private/reserved IPv4/IPv6 ranges, and embedded credentials).
- Real headless Chromium automation via an isolated Playwright worker service.
- Natural-language test planning with strict schema validation and deterministic fallback.
- Live execution progress, cancellation, and screenshot capture.
- Multi-viewport responsive testing (`1440×900` Desktop, `768×1024` Tablet, `390×844` Mobile).
- Real browser Web Vitals (`LCP`, `CLS`, `DCL`, initial load, transfer size).
- Automated SEO and machine-detectable accessibility checks.
- Strict separation of Browser/Runtime Errors, Failed Assertions/Interactions, and Quality Findings.
- Exportable reports in PDF, Markdown, and JSON.

## 6. AI Capabilities
- `src/ai/providers/gemini.ts` implements structured planning and post-run analysis via Google Gemini (`gemini-3.5-flash-lite` in production).
- AI output is validated with Zod before any browser step executes; arbitrary code execution is never permitted.
- Deterministic fallback activates automatically if Gemini is unavailable or rate-limited, and the UI/exports explicitly label `aiProvider` vs deterministic fallback.

## 7. User Journey
1. Visitor inspects `/`, `/platform`, `/workflow`, `/reporting`, or the read-only `/sample-report`.
2. User creates an account (`/signup`) or signs in (`/login`).
3. User submits a URL, viewport, depth (`SMOKE` or `STANDARD`), and optional instructions on `/audits/new`.
4. Live execution streams step updates and screenshots on `/monitoring` or `/runs/[id]`.
5. User triages separated errors/findings on `/issues`, `/performance`, `/responsive`, `/accessibility`, `/seo`, and exports PDF/MD/JSON from `/reports` or `/runs/[id]`.

## 8. Technical Architecture
- **Web & API:** Next.js App Router, TypeScript, Tailwind CSS v4, deployed on Vercel.
- **Database:** PostgreSQL on Neon with Prisma ORM (`TestRun`, `TestStep`, `DetectedIssue`, Better Auth tables).
- **Worker:** Separate Node.js + Playwright (`1.66.0`) Docker service on Railway communicating over HMAC/shared-secret signed callbacks.
- **Storage:** Private Vercel Blob (`PRIVATE_BLOB_STORE_ID` via OIDC) served through authenticated `/api/artifacts/[...path]`.
- **Realtime:** Server-Sent Events (`/api/runs/[id]/stream`).

## 9. Database Requirements
- `User`, `Session`, `Account`, `Verification` (Better Auth)
- `TestRun` (status, stage, healthScore, aiProvider, aiModel, telemetrySummary JSON, executiveSummary)
- `TestStep` (ordered stepNumber, actionType, selector, status, screenshotPath, durationMs)
- `DetectedIssue` (category, severity, title, explanation, reproductionSteps, suggestedFix, evidence JSON)

## 10. Security & Privacy
- HTTP-only Better Auth sessions, dynamic trusted-origin validation, SSRF target blocking, strict `userId` ownership checks on all run/artifact/export endpoints, and private screenshot storage.

## 11. Product Differentiation
- Zero-fake-data policy: every metric and issue corresponds to observed Chromium telemetry.
- Separated runtime errors vs failed assertions vs quality findings.
- Public read-only sample report backed by real database telemetry.

## 12. Future Roadmap
- Scheduled recurring audits (cron), webhook/Slack notifications, CI/CD GitHub Action triggers, Playwright trace/video artifacts, and transactional email password recovery.
