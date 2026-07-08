# citas-muelitas

Sistema de gestión de pacientes para clínica dental. Fase 0: bootstrap + walking skeleton.

## Cómo levantar

Desde la raíz del monorepo (`citas-muelitas/`):

1. Copiar `.env.example` a `.env` y ajustar secretos.
2. `pnpm install`
3. `docker compose up -d postgres redis`
4. `pnpm --filter @muelitas/api prisma:deploy`
5. `pnpm --filter @muelitas/api prisma:seed`
6. `pnpm dev` (levanta api + web en paralelo vía turbo)
7. Abrir http://localhost:3000 y usar el ADMIN sembrado (DNI · 12345678 · `Admin.Muelitas.2026`).

## Estructura

- `apps/api` — backend NestJS
- `apps/web` — frontend Next.js
- `packages/shared-types` — DTOs compartidos
- `packages/config` — configuración TS/ESLint base
