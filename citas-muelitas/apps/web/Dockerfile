# ============================================================================
# Web Dockerfile — Next.js 14 standalone + monorepo pnpm
# Contexto de build: root del monorepo (`citas-muelitas/`).
# ============================================================================

FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

# ----- builder: install + build ----- #
# Instalamos todo el workspace (igual que el Dockerfile del api). Con pnpm
# los binarios de cada app viven en apps/*/node_modules, así que un install
# completo es la forma confiable de tener `next` disponible en el build.
FROM base AS builder
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Activa output: "standalone" (ver apps/web/next.config.mjs)
ENV NEXT_STANDALONE=true
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @muelitas/shared-types build
RUN pnpm --filter @muelitas/web build

# ----- runner: standalone output ----- #
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Next standalone incluye el server + solo lo que necesita.
# Con outputFileTracingRoot = monorepo root, el server queda en apps/web/server.js
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

WORKDIR /app/apps/web

EXPOSE 3000

CMD ["node", "server.js"]
