# SitePilot AI — Playwright Worker Container Image
# Built separately from the Vercel-hosted Next.js web application.
FROM mcr.microsoft.com/playwright:v1.66.0-noble

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV WORKER_PORT=4001
ENV ALLOW_LOCALHOST_TARGETS=false

EXPOSE 4001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.WORKER_PORT || 4001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]
