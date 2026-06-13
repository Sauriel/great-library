# ── Build stage ────────────────────────────────────────────────────────────
FROM node:24-alpine AS build
WORKDIR /app

# Install dependencies (uses the lockfile when present for reproducible builds).
COPY package.json package-lock.json* ./
RUN npm ci || npm install

# Build the Nuxt/Nitro node-server bundle into .output
COPY . .
RUN npm run build

# ── Runtime stage ──────────────────────────────────────────────────────────
# Only the built output + Node runtime are needed. mysql2 is bundled into
# .output by Nitro; node:sqlite is part of Node itself — no native modules.
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
# SQLite file + cover images live here. Mount a persistent volume in Dokploy.
ENV DATA_DIR=/app/data

COPY --from=build /app/.output ./.output

RUN mkdir -p /app/data && chown -R node:node /app
USER node

VOLUME ["/app/data"]
EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
