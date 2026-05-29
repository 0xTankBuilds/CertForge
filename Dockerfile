# ---- Build Stage ----
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies (separate layer for caching)
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source and config files
COPY tsconfig.json ./
COPY next.config.mjs ./
COPY tailwind.config.mjs ./
COPY postcss.config.mjs ./
COPY drizzle.config.ts ./
COPY seed.ts ./
COPY src/ ./src/

# Ensure public directory exists (even if empty, for Next.js standalone)
RUN mkdir -p public

# Build the app
RUN npm run build

# Seed after build so changes to seed.ts don't invalidate build cache
COPY seed.ts ./
RUN npm run db:seed || echo "Seed skipped (data may already exist)"

# ---- Standalone Output Stage ----
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
EXPOSE 3000

# Copy pre-seeded database to a seed location (PVC mount at /app/data hides image content)
COPY --from=builder /app/data /app/seed-data

# Copy standalone output from builder
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/data ./data

# Copy sql.js WASM file — needed at runtime by sql.js for in-browser SQLite
COPY --from=builder /app/node_modules/sql.js/dist/sql-wasm.wasm ./node_modules/sql.js/dist/sql-wasm.wasm

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

# If PVC is empty, copy the pre-seeded database; then start server
CMD ["sh", "-c", "if [ ! -f /app/data/certforge.db ] && [ -f /app/seed-data/certforge.db ]; then cp /app/seed-data/certforge.db /app/data/certforge.db; fi && exec node server.js"]
