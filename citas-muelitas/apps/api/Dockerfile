# ============================================================================
# API Dockerfile — NestJS + Prisma + monorepo pnpm
# Contexto de build: root del monorepo (`citas-muelitas/`).
# ============================================================================

FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
# openssl requerido por Prisma en Debian slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ----- builder: install + build ----- #
FROM base AS builder
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @muelitas/shared-types build
RUN pnpm --filter @muelitas/api prisma:generate
RUN pnpm --filter @muelitas/api build

# ----- runner ----- #
FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

# Copiamos el node_modules ya resuelto del builder (incluye prisma client).
# No re-instalamos deps en runner para acelerar el deploy.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/packages/shared-types ./packages/shared-types
COPY --from=builder /app/packages/config ./packages/config

WORKDIR /app/apps/api

EXPOSE 3001

# Migraciones + arranque. `migrate deploy` es idempotente en producción.
CMD sh -c "npx prisma migrate deploy && node dist/main.js"
