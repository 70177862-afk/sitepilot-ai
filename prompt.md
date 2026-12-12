# SitePilot AI — Product & Engineering Specification (`prompt.md`)

> **Status:** Approved — Phase 1 In Progress
> **Workspace Inspected:** `c:\Users\HP\Desktop\project ai AHMAD` (Node.js `v26.13.1` and Git `2.56.1` available locally)
> **Approved Architecture Decisions:**
> 1. **Database:** PostgreSQL with Prisma ORM.
> 2. **AI Provider:** Google Gemini API as the initial provider, behind a modular provider interface so it can be swapped later.
> 3. **Browser Automation:** Playwright isolated in a dedicated worker service (`worker/`) rather than running inside Vercel serverless functions.
> 4. **Deployment Topology:** Next.js frontend + API on **Vercel**; Playwright worker deployed separately as a **Docker container** (e.g., Railway / Render / Fly.io / AWS ECS).
> 5. **Integrity Rule:** Strict **zero-fake-data policy** — every detected issue must be backed by actual browser telemetry or captured evidence.

---

## 1. Product Requirements

### 1.1 Product Vision
**SitePilot AI** is a commercially viable, AI-powered autonomous website testing platform. A user provides a target website URL—optionally paired with natural-language testing instructions—and SitePilot AI dispatches a real Playwright-driven browser agent (running in a dedicated worker service) to inspect the live site, interact with UI elements (links, buttons, forms, navigation), monitor browser console and network telemetry, capture visual evidence, and produce developer-ready bug reports with root-cause explanations and actionable fixes.

### 1.2 Core Functional Requirements
1. **Target URL Intake & Configuration**
   - Accept any valid `http://` or `https://` URL.
   - Support optional natural-language test instructions (e.g., *"Test the signup form validation, check all header navigation links, and verify the pricing toggle works"*).
   - Allow configurable test options: viewport preset (Desktop / Mobile), max step budget, and test depth (Quick Smoke vs. Standard Functional).
2. **Real Browser Automation (Playwright Worker)**
   - Launch an isolated headless Chromium browser context per test run inside the dedicated Playwright worker service.
   - Navigate, wait for network/render readiness, inspect interactive DOM elements, click buttons/links, fill and submit forms safely, and traverse navigation flows.
3. **Real Failure & Telemetry Detection**
   - Capture JavaScript runtime errors (`pageerror`), `console.error` / `console.warn` messages, failed network requests (`requestfailed`), and HTTP `4xx`/`5xx` responses.
   - Detect broken links, unresponsive/dead interactive elements, form submission failures, and unexpected navigation/render errors.
   - **Zero Fake Data Policy:** Every reported issue must originate from an actual observed failure during a real Playwright run and be supported by actual browser telemetry or captured evidence. No mocked, synthetic, or hallucinated test results.
4. **Evidence Capture**
   - Capture full-page and element-focused screenshots at key milestones and on every detected failure.
   - Store structured technical evidence alongside each issue: failing URL, CSS/ARIA selector, HTTP status/method, console stack trace, and timestamp.
5. **AI Reasoning, Explanations & Developer Fixes**
   - Powered initially by **Google Gemini API**, abstracted behind a modular `AIProvider` interface so providers (OpenAI, Anthropic, etc.) can be swapped without changing business logic.
   - Translate natural-language instructions into structured, executable browser test plans.
   - Analyze real failure telemetry + DOM context to produce clear bug explanations, severity ratings, reproduction steps, and concrete developer fix suggestions.
6. **Live Execution Experience**
   - Stream real-time test progress (stages, active browser actions, live screenshots, newly detected issues) to the UI while the worker executes the test.
7. **Test History & Downloadable Reports**
   - Persist all runs, steps, issues, and artifact metadata in PostgreSQL via Prisma ORM.
   - Provide searchable/filterable run history and exportable professional reports (Markdown, JSON, and printable/downloadable PDF).
8. **Authentication & Security**
   - Secure user registration, login, session management, and per-user data isolation.
   - Authenticated internal worker communication (shared secret / HMAC signature) and strict URL validation + SSRF safeguards on the browser worker.

### 1.3 Non-Functional Requirements
- **Modularity:** Strict separation between Next.js Frontend/API, Modular AI Layer, PostgreSQL/Prisma Persistence Layer, and the standalone Playwright Worker Service.
- **Reliability & Timeouts:** Hard per-step and per-run timeouts, clean browser context teardown on errors, and graceful failure reporting.
- **Performance:** Responsive UI with non-blocking asynchronous test execution and streamed updates.
- **Accessibility:** Keyboard-navigable UI, semantic HTML, WCAG AA contrast, and full `prefers-reduced-motion` support.
- **Extensibility:** Architecture prepared for future capabilities (multi-page crawl graphs, authenticated session testing, scheduled runs, CI/CD webhooks, visual regression diffs).

---

## 2. Target Users & Use Cases

| Persona | Profile | Primary Use Cases | Value Delivered |
| :--- | :--- | :--- | :--- |
| **Indie Founder / Solo Developer** | Ships fast without a dedicated QA engineer. | Runs a quick autonomous check before/after every deployment to catch broken links, console crashes, and broken forms. | Instant confidence without writing or maintaining brittle E2E scripts. |
| **Frontend / Full-Stack Engineer** | Works in a product team shipping frequent UI updates. | Describes a feature flow in plain English (e.g., *"Verify filter controls and checkout button on `/pricing`"*), inspects captured screenshots, stack traces, and AI-suggested fixes. | Faster debugging with verified evidence and concrete remediation guidance. |
| **QA Engineer / Lead** | Manages regression testing across multiple staging URLs. | Runs repeatable functional checks, tracks issue trends over time, and exports structured bug reports for engineering tickets. | Cuts manual exploratory triage time and standardizes bug reports. |
| **Digital Agency / Freelancer** | Delivers client websites and landing pages. | Audits client sites pre-launch and shares polished, downloadable QA reports as proof of quality. | Professional client-facing deliverables with visual proof. |

---

## 3. User Journeys

### Journey 1: Onboarding & Authentication
1. User lands on the SitePilot AI entry page or sign-in screen.
2. User creates an account (email + password, securely hashed) or signs in.
3. User is redirected to the **Dashboard**, seeing an empty state (for new users) with a clear call-to-action to run their first test—never fake sample metrics.

### Journey 2: Launching an Autonomous or Guided Test
1. User clicks **New Test** (or uses the primary URL bar on the Dashboard).
2. User enters a target URL (e.g., `https://example.com`).
3. User optionally enters natural-language instructions and selects viewport (Desktop/Mobile).
4. User clicks **Run Test**.
5. Next.js API validates the URL, creates a `TestRun` record (`QUEUED`) in PostgreSQL, dispatches the job to the Playwright Worker service over authenticated HTTP, and navigates the user to the **Live Run View** (`/runs/[id]`).

### Journey 3: Monitoring Live Execution
1. On `/runs/[id]`, the user watches an animated **Testing Progress Timeline** move through stages: *Initializing Browser → Inspecting Page → Planning Tests → Executing Actions → Analyzing Findings → Generating Report*.
2. As the Playwright worker executes each action and persists progress/events, the live feed displays the current action, updates the latest browser screenshot preview, and immediately highlights any real issues discovered.
3. Upon completion, the final **Test Summary** animates into view with health score, pass/fail breakdown, and issue list.

### Journey 4: Inspecting Issues & Exporting Reports
1. User clicks any detected issue to open the **Issue Detail Drawer / Panel**.
2. User views captured screenshot evidence, raw technical telemetry (console trace, network status/URL, selector), and AI-generated plain-English explanation, reproduction steps, and suggested developer fix.
3. User clicks **Export Report** to download a formatted **PDF**, **Markdown**, or **JSON** report.

### Journey 5: Reviewing History & Re-Running Tests
1. User navigates to **Test History** (`/runs`), filters by domain, status, or severity.
2. User compares past runs for the same URL to confirm whether previous bugs were resolved.
3. User clicks **Re-run Test** to execute the same configuration against an updated deployment.

---

## 4. Complete Feature Breakdown

### 4.1 Authentication & User Management
- Email/password registration and login with strong password hashing (`bcryptjs`).
- Secure HTTP-only, `SameSite=Lax` session cookies (Auth.js / NextAuth.js v5 or clean signed session cookies).
- Protected API routes and middleware ensuring users can only access their own test runs and artifacts.

### 4.2 Dashboard Overview
- **Quick-Launch Bar:** Immediate URL + optional natural-language prompt input.
- **Real Telemetry Summary:** Total runs, average pass rate, open/detected issues across recent runs (computed strictly from the user's real PostgreSQL records; clean empty state when no runs exist).
- **Recent Runs Table:** Domain, status badge, issue count by severity, duration, timestamp, quick actions (View, Re-run).
- **Interactive Analytics Chart:** Issue trends / run health over time (only rendered with real run data).

### 4.3 Test Runner Configuration
- Target URL input with real-time format validation.
- Natural-language test prompt textarea with clickable prompt templates.
- Execution settings: Viewport (`1440×900` Desktop / `390×844` Mobile), max action steps (5–20), and test depth (`SMOKE` / `STANDARD`).

### 4.4 Playwright Worker Service (`worker/`)
- Standalone Node.js + TypeScript service packaged for container deployment (Docker with Playwright Chromium).
- Isolated browser context per run (clean cookies, cache, storage) with concurrency cap.
- Automatic listeners attached before navigation: `console`, `pageerror`, `requestfailed`, `response` (`>= 400`).
- Interactive DOM extractor: collects visible links, buttons, inputs, forms, and ARIA roles into a compact structured snapshot.
- Safe action executor: `navigate`, `click`, `fill`, `select`, `press`, `scroll`, `wait`, `assert_visible`, `assert_text`, `check_links`.
- Authenticated callback/persistence: reports step updates, telemetry, screenshots, and final results back to the database / web API.

### 4.5 Modular AI Agent & Bug Intelligence Layer (`src/ai/`)
- **Provider Abstraction:** Clean `AIProvider` interface with **Google Gemini** (`@google/genai` or `@ai-sdk/google`) as the initial adapter; future adapters (OpenAI, Anthropic) drop in via `AI_PROVIDER` env var.
- **Test Planner:** Combines the user's natural-language instructions with the real extracted DOM snapshot to generate a Zod-validated sequence of Playwright actions.
- **Failure Analyzer:** Receives **only real observed failures** (console traces, HTTP errors, failed assertions, broken links, DOM snippets) and generates structured bug reports (title, severity, category, explanation, reproduction steps, suggested developer fix).
- **Executive Summary Generator:** Synthesizes run metrics and real findings into a concise summary.

### 4.6 Live Testing Monitor & Timeline
- Real-time Server-Sent Events (SSE) stream from Next.js API (`/api/runs/[id]/stream`) backed by live run state updates.
- Stage-by-stage animated progress bar, live action feed, crossfading screenshot viewport, and real-time issue highlight cards.

### 4.7 Reports, Evidence & Export
- Detailed run report page with tabs/filters: *Overview*, *Issues*, *Execution Steps*, *Console & Network Logs*.
- Full-resolution screenshot viewer with zoom/lightbox.
- Downloadable exports: **Markdown (`.md`)**, **JSON (`.json`)**, and **PDF (`.pdf`)**.

---

## 5. Technical Architecture

### 5.1 High-Level Stack
- **Frontend & Web API (Vercel):** Next.js (App Router), TypeScript, Tailwind CSS, Motion (`motion/react`), Lucide Icons, Recharts.
- **Database:** PostgreSQL with **Prisma ORM** (compatible with Neon, Supabase, Railway Postgres, or local PostgreSQL).
- **AI Layer:** Modular `AIProvider` abstraction (`src/ai/`) using **Google Gemini API** as the initial provider, with strict Zod schema validation.
- **Browser Automation Service (Containerized):** Standalone Node.js + TypeScript **Playwright Worker** (`worker/`) running headless Chromium, deployed separately in Docker (Railway / Render / Fly.io / AWS ECS).
- **Artifact Storage:** Clean `StorageProvider` abstraction — local filesystem in development, swappable to Vercel Blob / S3 / Cloudflare R2 in production.

### 5.2 Architectural Separation of Concerns

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Vercel: Next.js App Router (Web + API)               │
│  UI: Dashboard │ New Test │ Live Monitor (SSE) │ Issue Viewer │ History │
│  API: Auth │ Runs CRUD │ Worker Dispatch │ Worker Callbacks │ Exports   │
│  AI Layer (/src/ai): Modular AIProvider -> GeminiAdapter (default)      │
└──────────────────┬───────────────────────────────────┬──────────────────┘
                   │ Prisma ORM                        │ Authenticated HTTP
                   │ (PostgreSQL)                      │ (X-Worker-Secret)
┌──────────────────▼──────────────────┐   ┌────────────▼──────────────────┐
│            PostgreSQL               │   │  Container: Playwright Worker │
│  users │ test_runs │ test_steps     │   │  (/worker)                    │
│  detected_issues │ artifacts        │   │  - Chromium Context Manager   │
└──────────────────▲──────────────────┘   │  - DOM Snapshot Extractor     │
                   │                      │  - Telemetry Hooks            │
                   │                      │  - Safe Action Executor       │
                   └──────────────────────┤  - Screenshot Capture         │
                     Progress & Evidence  └───────────────────────────────┘
```

### 5.3 Repository Structure
```text
/
├── prisma/
│   └── schema.prisma           # PostgreSQL schema (User, TestRun, TestStep, DetectedIssue)
├── src/                        # Next.js Web App & API (deployed to Vercel)
│   ├── app/
│   │   ├── (auth)/             # Login, Register pages (Phase 2)
│   │   ├── (dashboard)/        # Protected SaaS shell (Phase 2+)
│   │   ├── api/
│   │   │   ├── health/         # App + PostgreSQL health check (Phase 1)
│   │   │   ├── auth/           # Auth endpoints (Phase 2)
│   │   │   ├── runs/           # Run CRUD, dispatch, SSE stream, export (Phase 5-6)
│   │   │   └── worker/         # Authenticated worker callback endpoints (Phase 3-5)
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── ai/                     # Modular AI reasoning layer (no Playwright/UI imports)
│   │   ├── types.ts            # AIProvider interface & structured I/O contracts
│   │   ├── schemas.ts          # Zod schemas for test plans & bug analyses
│   │   ├── providers/
│   │   │   └── gemini.ts       # Google Gemini API adapter (initial provider)
│   │   └── index.ts            # Provider factory (reads AI_PROVIDER env)
│   ├── components/
│   │   ├── ui/                 # Reusable primitives
│   │   ├── layout/             # Sidebar, Topbar, PageTransition
│   │   ├── dashboard/          # Stats, Charts, RecentRuns
│   │   └── runner/             # LiveTimeline, BrowserPreview, IssueCard
│   ├── db/
│   │   └── prisma.ts           # Prisma Client singleton
│   ├── lib/
│   │   ├── env.ts              # Zod-validated environment variables
│   │   ├── storage.ts          # Artifact storage abstraction (local / cloud)
│   │   ├── url-guard.ts        # URL validation & SSRF protection
│   │   └── worker-client.ts    # Authenticated HTTP client to dispatch jobs to worker
│   └── types/                  # Shared domain contracts (Web <-> Worker)
├── worker/                     # Standalone Playwright Worker Service (Containerized)
│   ├── src/
│   │   ├── index.ts            # Worker HTTP server (/health, /jobs/execute)
│   │   ├── env.ts              # Worker Zod environment validation
│   │   ├── contracts.ts        # Job request/response & event payload types
│   │   └── automation/         # Playwright browser, telemetry, DOM & action modules (Phase 3)
│   ├── Dockerfile              # Playwright container image definition
│   ├── package.json
│   └── tsconfig.json
├── .env.example
├── next.config.ts
├── package.json
└── prompt.md
```

---

## 6. Database Design (PostgreSQL + Prisma ORM)

All primary keys use native PostgreSQL `UUID`, all timestamps use `TIMESTAMPTZ`, bounded fields use PostgreSQL `ENUM`s, and all foreign keys & hot query paths are indexed.

### 6.1 Tables & Models

#### 1. `users` (`User`)
- `id`: `UUID` PK
- `name`: `TEXT`
- `email`: `TEXT` UNIQUE (indexed)
- `passwordHash`: `TEXT`
- `createdAt`, `updatedAt`: `TIMESTAMPTZ`

#### 2. `test_runs` (`TestRun`)
- `id`: `UUID` PK
- `userId`: `UUID` FK → `users.id` (`ON DELETE CASCADE`)
- `targetUrl`: `TEXT`
- `domain`: `TEXT`
- `instructions`: `TEXT?`
- `viewport`: `ViewportPreset` (`DESKTOP` | `MOBILE`)
- `depth`: `TestDepth` (`SMOKE` | `STANDARD`)
- `maxSteps`: `INT` (default `12`)
- `status`: `RunStatus` (`QUEUED` | `RUNNING` | `COMPLETED` | `FAILED` | `CANCELLED`)
- `currentStage`: `RunStage` (`INIT` | `INSPECT` | `PLAN` | `EXECUTE` | `ANALYZE` | `REPORT`)
- `healthScore`: `INT?` (0–100, deterministic from real results)
- `executiveSummary`: `TEXT?`
- `telemetrySummary`: `JSONB?` (`{ consoleErrors, pageErrors, failedRequests, brokenLinks, loadTimeMs }`)
- `errorMessage`: `TEXT?`
- `startedAt`, `completedAt`: `TIMESTAMPTZ?`
- `durationMs`: `INT?`
- `createdAt`, `updatedAt`: `TIMESTAMPTZ`
- **Indexes:** `(userId, createdAt DESC)`, `(userId, domain, createdAt DESC)`, `(status)`

#### 3. `test_steps` (`TestStep`)
- `id`: `UUID` PK
- `runId`: `UUID` FK → `test_runs.id` (`ON DELETE CASCADE`)
- `stepNumber`: `INT`
- `actionType`: `StepActionType` (`NAVIGATE` | `INSPECT` | `CLICK` | `FILL` | `SUBMIT` | `CHECK_LINKS` | `ASSERT` | `WAIT`)
- `description`: `TEXT`
- `selector`: `TEXT?`
- `url`: `TEXT?`
- `status`: `StepStatus` (`PENDING` | `RUNNING` | `PASSED` | `FAILED` | `SKIPPED`)
- `screenshotPath`: `TEXT?`
- `errorDetail`: `TEXT?`
- `durationMs`: `INT?`
- `createdAt`: `TIMESTAMPTZ`
- **Indexes:** `(runId, stepNumber)`

#### 4. `detected_issues` (`DetectedIssue`)
- `id`: `UUID` PK
- `runId`: `UUID` FK → `test_runs.id` (`ON DELETE CASCADE`)
- `stepId`: `UUID?` FK → `test_steps.id` (`ON DELETE SET NULL`)
- `category`: `IssueCategory` (`CONSOLE_ERROR` | `PAGE_ERROR` | `NETWORK_ERROR` | `BROKEN_LINK` | `INTERACTION_FAILURE` | `FORM_ERROR`)
- `severity`: `IssueSeverity` (`CRITICAL` | `HIGH` | `MEDIUM` | `LOW`)
- `title`: `TEXT`
- `explanation`: `TEXT`
- `reproductionSteps`: `JSONB` (`string[]`)
- `suggestedFix`: `TEXT`
- `evidence`: `JSONB` (`{ pageUrl, selector, httpStatus, requestUrl, consoleMessage, stackTrace, screenshotPath, observedAt }`)
- `createdAt`: `TIMESTAMPTZ`
- **Indexes:** `(runId, severity)`, `(stepId)`

---

## 7. AI & Browser Automation Workflow

### 7.1 End-to-End Execution Pipeline
1. **Stage 1 — Validation & Worker Dispatch (`INIT`)**
   - Web API validates URL & SSRF rules, persists `TestRun` (`QUEUED`), and dispatches the job to the Playwright Worker (`POST /jobs/execute` with shared secret header).
   - Worker launches an isolated Playwright Chromium context with `console`, `pageerror`, `requestfailed`, and `response` telemetry listeners attached before navigation.
2. **Stage 2 — Page Load & DOM Discovery (`INSPECT`)**
   - Worker navigates to `targetUrl`, captures the baseline screenshot, and extracts a compact structured **Interactive DOM Snapshot** (links, buttons, forms, inputs, headings, ARIA roles).
3. **Stage 3 — AI Test Planning (`PLAN`)**
   - The DOM Snapshot + user's natural-language instructions are sent to the modular `AIProvider` (Google Gemini initially) to produce a Zod-validated `TestPlan` of concrete actions.
   - Deterministic fallback checks (broken links, primary controls, console/network errors) ensure resilience if no instructions are given or if the LLM is transiently unavailable.
4. **Stage 4 — Controlled Playwright Execution (`EXECUTE`)**
   - Worker executes each step with strict per-action timeouts, records newly triggered console/page/network errors, runs real link-status checks, and captures screenshots on failures and key transitions.
   - Every step update and screenshot is persisted and streamed to the UI.
5. **Stage 5 — Evidence-Backed AI Analysis (`ANALYZE`)**
   - **Zero-Fake-Data Enforcement:** Only verified failures with actual telemetry/evidence from Stages 2–4 are sent to the AI Analyzer. If 0 real failures occurred, 0 issues are reported.
   - Gemini generates structured JSON (`title`, `severity`, `category`, `explanation`, `reproductionSteps`, `suggestedFix`) grounded strictly in the captured evidence payload.
6. **Stage 6 — Final Report & Summary (`REPORT`)**
   - Deterministic `healthScore` calculated from real pass/fail ratios and issue severities.
   - Executive summary persisted, Chromium context closed cleanly, and `TestRun` marked `COMPLETED`.

---

## 8. UI/UX & Animation Requirements

### 8.1 Visual Design Direction
- **Aesthetic:** Crisp, modern developer SaaS (clean neutral surfaces, hairline borders, sharp visual hierarchy).
- **Anti-Patterns Avoided:** No generic AI gradients, no excessive nested cards, no repetitive filler sections.
- **Typography:** Clean sans-serif (`Geist` / `Inter`) + monospace (`Geist Mono` / `JetBrains Mono`) for URLs, selectors, HTTP codes, and traces.
- **Color System:** High-contrast slate/zinc neutrals with purposeful semantic accents (Indigo/Blue active, Emerald pass, Amber medium/warning, Rose critical/fail).
- **Responsive Design:** Collapsible desktop sidebar, mobile drawer navigation, and adaptive stacked layouts.

### 8.2 Motion & Animation Specification (`motion/react`)
- Smooth, lightweight GPU-composited transitions (`transform`, `opacity`), strictly respecting `useReducedMotion()` / `prefers-reduced-motion: reduce`.
- Includes page transitions, staggered dashboard entrance, animated sidebar indicator (`layoutId`), button micro-interactions, smooth modals/drawers, shimmer skeletons, and interactive charts.
- **Signature Live Testing Progress Experience:**
  - Animated stage pipeline (`Init → Inspect → Plan → Execute → Analyze → Report`).
  - Split-view live browser action feed + crossfading screenshot viewport.
  - Real-time issue highlight pulse as actual failures are detected.
  - Animated final summary reveal with health score and severity breakdown.

---

## 9. Development Phases

Each phase requires passing its **Verification Gate** before starting the next phase.

### Phase 1: Project Foundation & Core Architecture *(Current Phase)*
- Initialize Next.js (App Router) + TypeScript + Tailwind CSS + Motion + ESLint.
- Scaffold standalone Playwright Worker service (`worker/`) with TypeScript config, health/job endpoints contract, and `Dockerfile`.
- Configure Zod environment validation (`.env.example`, `src/lib/env.ts`, `worker/src/env.ts`).
- Configure PostgreSQL + Prisma ORM schema (`User`, `TestRun`, `TestStep`, `DetectedIssue`), Prisma client singleton, and `/api/health` endpoint.
- Establish modular architecture: `src/ai/` (modular `AIProvider` interface + Gemini provider stub/config), `src/lib/storage.ts`, `src/lib/url-guard.ts`, `src/lib/worker-client.ts`, `src/types/`.
- **Verification Gate:** Web app typecheck (`tsc --noEmit`), ESLint, Next.js production build (`npm run build`), Prisma schema validation (`prisma validate`) & client generation (`prisma generate`), and Worker TypeScript build all pass cleanly.

### Phase 2: Authentication & SaaS Application Shell
- Implement user registration, login, logout, and protected route middleware backed by PostgreSQL/Prisma.
- Build the responsive SaaS shell (collapsible animated sidebar, topbar, page transitions, reusable UI kit, reduced-motion support, honest empty states).
- **Verification Gate:** Register/login/logout verified end-to-end; unauthenticated requests to protected routes/APIs return `401`.

### Phase 3: Playwright Worker Engine
- Implement real Playwright browser runner inside `worker/` (isolated Chromium context, telemetry listeners, DOM extractor, safe action executor, link checker, screenshot capture).
- Connect web API dispatch + authenticated worker callbacks.
- **Verification Gate:** Execute worker against a local test fixture page with intentional bugs (broken link, console error, failing API call, broken form) and verify all real failures and screenshots are captured with zero fake data.

### Phase 4: Modular AI Layer (Google Gemini)
- Implement Google Gemini adapter for `planner.ts` (natural language + DOM → Zod-validated test plan) and `analyzer.ts` (real telemetry/evidence → bug explanation & developer fix).
- Verify clean provider swap architecture and graceful fallback behavior.
- **Verification Gate:** Natural-language prompt generates valid executable plans; real failure telemetry generates grounded, schema-valid bug reports.

### Phase 5: Live Execution Streaming & Interactive Runner UI
- Implement SSE streaming endpoint (`/api/runs/[id]/stream`) and New Test / Live Testing Monitor (`/runs/[id]`) with the signature animated progress timeline, live screenshot preview, and real-time issue highlights.
- **Verification Gate:** Trigger a real test from the UI and verify live stage transitions, streaming screenshots, real-time issue detection, and final summary animation.

### Phase 6: Reports, History, Analytics & Export
- Build Issue Detail Drawer, searchable/filterable Test History (`/runs`), one-click re-run, real Dashboard Analytics (Recharts), and Markdown / JSON / PDF report exports.
- **Verification Gate:** Filtering, re-runs, dashboard metrics, and exported reports verified with real run data.

### Phase 7: Hardening, Polish & Deployment Readiness
- Error handling, timeouts, concurrency limits, browser cleanup, accessibility/reduced-motion audit, E2E test suite, and Vercel + Docker deployment verification.
- **Verification Gate:** Full test suite passes, zero TypeScript/lint errors, production build and worker Docker build verified.

---

## 10. Testing & Deployment Strategy

### 10.1 Testing Strategy
- **Unit Tests:** URL/SSRF validator, DOM snapshot serializer, failure deduplication, Zod AI schemas, deterministic health score, and export formatters.
- **Worker Integration Tests:** Local HTML/API fixture server with known intentional defects + clean baseline page to verify 100% real detection and zero false positives.
- **E2E Tests:** Full auth flow + live test execution + persisted report inspection & export.
- **Accessibility & Responsive Checks:** Desktop (`1440px`), mobile (`390px`), and `prefers-reduced-motion: reduce`.

### 10.2 Environment Variables & Secrets
Managed via `.env.local` (web) and `worker/.env` (worker), documented in `.env.example`:
- `DATABASE_URL` — PostgreSQL pooled connection string
- `DIRECT_URL` — PostgreSQL direct connection string (for Prisma migrations)
- `AUTH_SECRET` — Session signing secret
- `AI_PROVIDER` — `gemini` (default; extensible to `openai` | `anthropic`)
- `GEMINI_API_KEY` — Google Gemini API key
- `GEMINI_MODEL` — e.g., `gemini-2.5-flash`
- `WORKER_URL` — Base URL of the Playwright worker service (e.g., `http://localhost:4001`)
- `WORKER_SHARED_SECRET` — Shared secret for authenticating Web ↔ Worker HTTP requests
- `STORAGE_DRIVER` — `local` | `vercel-blob` | `s3`
- `ALLOW_LOCALHOST_TARGETS` — `true` in dev only, `false` in production

### 10.3 Deployment Topology
- **Next.js App (Vercel):** Deployed directly to Vercel with automatic preview deployments, connected to managed PostgreSQL (e.g., Neon or Supabase) and cloud artifact storage (Vercel Blob / S3 / R2).
- **Playwright Worker (Containerized):** Built from `worker/Dockerfile` (based on `mcr.microsoft.com/playwright`) and deployed to Railway, Render, Fly.io, or AWS ECS, communicating with the Vercel API over HTTPS with `X-Worker-Secret` authentication.
- **CI/CD (GitHub Actions):** Runs `lint` → `typecheck` → `prisma validate` → `unit tests` → `next build` → `worker build` on every pull request.
