# Multi-stage Dockerfile for BranchOut (Node 22 + SQLite + Vite SPA + Gemini AI)
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

COPY . .
RUN npm run build

FROM node:22-slim AS runner

WORKDIR /app

ARG PORT=3000
ENV NODE_ENV=production
ENV PORT=${PORT}
ENV DATABASE_PATH=./data/branchout.db

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev --no-audit --no-fund; fi && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY server.ts db.ts ./

RUN mkdir -p /app/data

EXPOSE ${PORT}

VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "import('dotenv/config').catch(() => {}).then(() => fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health')).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.ts"]
