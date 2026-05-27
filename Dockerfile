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

# Build the app and seed the database
RUN npm run build
RUN npm run db:seed || echo "Seed skipped (data may already exist)"

# ---- Standalone Output Stage ----
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
EXPOSE 3000

# Copy standalone output from builder
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/data ./data

# Copy sql.js WASM file — needed at runtime by sql.js for in-browser SQLite
COPY --from=builder /app/node_modules/sql.js/dist/sql-wasm.wasm ./node_modules/sql.js/dist/sql-wasm.wasm

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

CMD ["node", "server.js"]
