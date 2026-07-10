# ============================================================================
# API Dockerfile — NestJS + Prisma + monorepo pnpm
# Multi-stage: deps → builder → runner
# Usa el contexto del monorepo completo (root: citas-muelitas/).
# ============================================================================

# ----- Base con pnpm -----
FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
# openssl requerido por Prisma en debian-slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ----- deps: instala todo con lockfile -----
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/config/package.json ./packages/config/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile

# ----- builder: compila shared-types y api -----
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY . .
RUN pnpm --filter @muelitas/shared-types build
RUN pnpm --filter @muelitas/api prisma:generate
RUN pnpm --filter @muelitas/api build

# ----- runner: imagen final ligera -----
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3001

# Solo prod deps
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/config/package.json ./packages/config/
RUN pnpm install --frozen-lockfile --prod --filter @muelitas/api...

# Artefactos compilados
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/src ./packages/shared-types/src

# Prisma client generado
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

WORKDIR /app/apps/api

EXPOSE 3001

# Al arrancar: aplica migraciones pendientes y luego lanza el server.
# `prisma migrate deploy` es idempotente y seguro en producción.
CMD sh -c "npx prisma migrate deploy && node dist/main.js"
