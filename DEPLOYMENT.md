# SitePilot AI — Production Deployment Guide

This guide covers deploying **SitePilot AI** across its three production components:
1. **Neon PostgreSQL** (Database)
2. **Playwright Worker Container** (`worker/Dockerfile` on Railway, Render, Fly.io, or AWS ECS)
3. **Next.js Web App** (Vercel)

---

## Step 1: Initialize Git & Push to GitHub

1. Confirm `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `worker/.env`, `storage/`, and `.neon`.
2. Initialize Git and push:
   ```bash
   git init
   git add .
   git status   # Verify NO .env* or storage/ files are staged
   git commit -m "Initial SitePilot AI release (Phases 1-8)"
   git branch -M main
   git remote add origin <YOUR_GITHUB_REPO_URL>
   git push -u origin main
   ```

---

## Step 2: Prepare Neon PostgreSQL

Run Prisma migrations against your production Neon branch using `DATABASE_URL_UNPOOLED`:
```bash
npx prisma migrate deploy
```
*(Your `production` branch `neondb` already has all 4 migrations applied.)*

---

## Step 3: Deploy the Playwright Worker (`worker/Dockerfile`)

Deploy the `worker/` directory as a Docker container service (e.g., Railway, Render, Fly.io, or ECS).
Set these **Worker** environment variables:

| Variable | Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `WORKER_PORT` | `4001` (or platform `PORT`) |
| `WORKER_SHARED_SECRET` | Strong random secret (`openssl rand -base64 32`) — **must match Vercel** |
| `WEB_APP_CALLBACK_URL` | `https://your-app.vercel.app` |
| `MAX_CONCURRENT_RUNS` | `2` (adjust to container RAM/CPU) |
| `MAX_QUEUED_RUNS` | `25` |
| `ALLOW_LOCALHOST_TARGETS` | `false` (**critical SSRF protection**) |

Verify the worker container health endpoint returns `200`:
```bash
curl https://your-worker-domain.com/health
```

---

## Step 4: Deploy Next.js Web App to Vercel

Import the GitHub repository into **Vercel** (root directory `.`). Configure these **Vercel** environment variables:

| Variable | Scope | Value |
| :--- | :--- | :--- |
| `DATABASE_URL` | Production & Preview | Neon **pooled** (`-pooler`) connection string |
| `DATABASE_URL_UNPOOLED` | Production & Preview | Neon **direct/unpooled** connection string |
| `BETTER_AUTH_SECRET` | Production & Preview | Strong random secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Production only | `https://your-app.vercel.app` *(leave unset for Preview URLs)* |
| `NEXT_PUBLIC_APP_URL` | Production | `https://your-app.vercel.app` |
| `AI_PROVIDER` | Production & Preview | `gemini` |
| `GEMINI_API_KEY` | Production & Preview | Your Google Gemini API key |
| `GEMINI_MODEL` | Production & Preview | `gemini-2.5-flash` |
| `WORKER_URL` | Production & Preview | `https://your-worker-domain.com` |
| `WORKER_SHARED_SECRET` | Production & Preview | Exact same secret set on the Playwright worker |
| `STORAGE_DRIVER` | Production & Preview | `vercel-blob` *(or `s3` for S3/R2)* |
| `BLOB_READ_WRITE_TOKEN` | Production & Preview | Vercel Blob private store token *(if `STORAGE_DRIVER=vercel-blob`)* |
| `ALLOW_LOCALHOST_TARGETS` | Production | `false` |

*(If using S3 / Cloudflare R2 instead of Vercel Blob, set `STORAGE_DRIVER="s3"`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.)*

---

## Step 5: Verify Production Live End-to-End

Once both Vercel and the Worker are live, run the automated production verification suite:
```bash
APP_URL="https://your-app.vercel.app" TARGET_TEST_URL="https://example.com" npm run verify:prod
```
This verifies `/api/health`, security headers, Better Auth sign-up, Playwright worker execution, live Gemini AI planning/analysis, SSE streaming, cloud artifact storage download, and MD/JSON/PDF exports.
