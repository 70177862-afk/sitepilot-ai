# SitePilot AI — Environment Variables (`environment_setup.md`)

Never commit `.env`, `.env.local`, or real secrets to GitHub.

## Web Application (Vercel)

| Variable | Service | Required | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Neon / Prisma | Yes | Pooled PostgreSQL connection string for runtime queries. |
| `DATABASE_URL_UNPOOLED` | Neon / Prisma | Yes | Direct PostgreSQL connection string for `prisma migrate`. |
| `BETTER_AUTH_SECRET` | Better Auth | Yes | 32+ char secret signing session cookies. |
| `BETTER_AUTH_URL` | Better Auth | Yes | Canonical web app URL (`https://sitepilot-ai-beta.vercel.app`). |
| `NEXT_PUBLIC_APP_URL` | Next.js | Yes | Public canonical URL used by client links and metadata. |
| `AI_PROVIDER` | AI Layer | Yes | Active AI provider key (`gemini`). |
| `GEMINI_API_KEY` | Google Gemini | Optional* | Gemini API key (*deterministic fallback runs when absent/blocked). |
| `GEMINI_MODEL` | Google Gemini | Optional | Model override (production uses `gemini-3.5-flash-lite`). |
| `AI_REQUEST_TIMEOUT_MS` | AI Layer | Optional | Request timeout in ms (e.g. `25000`). |
| `AI_MAX_RETRIES` | AI Layer | Optional | Transient retry count (e.g. `2`). |
| `AI_DAILY_RUN_LIMIT` | AI Layer | Optional | Per-user daily AI run cap (e.g. `50`). |
| `WORKER_URL` | Railway Worker | Yes | Base URL of the deployed Playwright worker (`https://sitepilot-ai-production.up.railway.app`). |
| `WORKER_SHARED_SECRET` | Web <-> Worker | Yes | Shared secret authenticating dispatch and worker callbacks. |
| `MAX_ACTIVE_RUNS_PER_USER` | Concurrency | Optional | Concurrent active runs limit (default `3`). |
| `STORAGE_DRIVER` | Artifacts | Yes | `vercel-blob` in production (`local` in dev). |
| `PRIVATE_BLOB_STORE_ID` | Vercel Blob | Yes (prod) | Private Vercel Blob store ID using Vercel OIDC auth. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob | Optional | Only needed when OIDC is unavailable; not required on Vercel OIDC. |
| `ALLOW_LOCALHOST_TARGETS` | Security | Yes | Must be `false` in production (SSRF protection). |
| `RESEND_API_KEY` | Better Auth | Optional | Enables automated Forgot Password email delivery via Resend. |
| `EMAIL_FROM` | Better Auth | Optional | Sender header used when `RESEND_API_KEY` is configured. |

## Playwright Worker Service (Railway)

| Variable | Service | Required | Purpose |
|---|---|---|---|
| `PORT` | Railway | Yes | HTTP server port (`4001` or Railway-assigned `PORT`). |
| `WORKER_SHARED_SECRET` | Worker Auth | Yes | Must match `WORKER_SHARED_SECRET` on Vercel. |
| `ALLOW_LOCALHOST_TARGETS` | Security | Yes | Must be `false` in production. |
| `RUN_TIMEOUT_MS` | Execution | Optional | Max run timeout (e.g. `240000`). |
| `ACTION_TIMEOUT_MS` | Execution | Optional | Max per-step Playwright locator timeout (e.g. `10000`). |
