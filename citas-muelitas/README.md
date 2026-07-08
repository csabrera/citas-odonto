# citas-muelitas

Sistema de gestión de pacientes para clínica dental. Fase 0: bootstrap + walking skeleton.

## Cómo levantar

1. Copiar `.env.example` a `.env` y ajustar secretos.
2. `pnpm install`
3. `docker compose up postgres redis -d`
4. `pnpm --filter api prisma migrate deploy`
5. `pnpm --filter api prisma db seed`
6. `pnpm dev`
7. Abrir http://localhost:3000/login y usar el ADMIN sembrado.

## Estructura

- `apps/api` — backend NestJS
- `apps/web` — frontend Next.js
- `packages/shared-types` — DTOs compartidos
- `packages/config` — configuración TS/ESLint base
