# SitePilot AI — Deployment Guide (`deployment_guide.md`)

## 1. Architecture Overview
- **Web App:** Next.js App Router on Vercel (`https://sitepilot-ai-beta.vercel.app`), auto-deployed from GitHub `main`.
- **Database:** Neon PostgreSQL (`DATABASE_URL` pooled + `DATABASE_URL_UNPOOLED` for migrations).
- **Playwright Worker:** Separate Docker service (`worker/Dockerfile` on `mcr.microsoft.com/playwright:v1.66.0-noble`) on Railway (`https://sitepilot-ai-production.up.railway.app`).
- **Storage:** Private Vercel Blob (`PRIVATE_BLOB_STORE_ID` via Vercel OIDC).

## 2. Database Migrations
Run against production Neon before deploying breaking schema changes:
```bash
npx prisma migrate deploy
```

## 3. Railway Worker Deployment
1. Root directory / Dockerfile path: `worker/Dockerfile`.
2. Ensure `worker/package.json` Playwright version matches the base image (`1.66.0`).
3. Set `WORKER_SHARED_SECRET` and `ALLOW_LOCALHOST_TARGETS=false` in Railway.
4. Verify `/health` returns `{"status":"ok"}`.

## 4. Vercel Web Deployment
1. Connect `70177862-afk/sitepilot-ai` branch `main`.
2. Configure all required environment variables listed in `environment_setup.md`.
3. Push to `main` to trigger Vercel production build (`npm run build`).
4. Verify `https://sitepilot-ai-beta.vercel.app/api/health` reports:
   - `database.status === "connected"`
   - `worker.status === "ok"`
   - `readiness.ready === true`
