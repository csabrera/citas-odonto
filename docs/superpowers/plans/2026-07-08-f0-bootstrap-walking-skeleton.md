# Fase 0 — Bootstrap + Walking Skeleton — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levantar el monorepo, la base de datos y el auth mínimo para que un ADMIN se loguee desde el navegador y vea un dashboard protegido con su nombre y sede activa, todo iniciable con `docker compose up`.

**Architecture:** Monorepo pnpm + Turbo con dos apps (`apps/api` en NestJS 10, `apps/web` en Next.js 14 App Router) que comparten DTOs desde `packages/shared-types`. PostgreSQL 16 aloja los datos vía Prisma; Redis 7 queda provisionado para fases futuras (F5+). El auth usa JWT (access 15min + refresh 7d) con Argon2 para hashing de contraseñas. Los campos multi-tenant (`clinicId`, `branchId`) están en `User` desde este día.

**Tech Stack:** Node 20 LTS, pnpm 9, Turbo 2, NestJS 10, Next.js 14, Prisma 5, PostgreSQL 16, Redis 7, TypeScript 5, Tailwind CSS 3, `argon2` (npm), `@nestjs/jwt`, Passport-JWT, Playwright, Jest (NestJS default), Vitest para paquetes compartidos.

## Global Constraints

- **Multi-tenant desde F0:** cada tabla que pertenezca a una clínica lleva `clinicId` (FK a `Clinic`); las que pertenecen a sede llevan `branchId` (FK a `Branch`). `User` tiene ambos.
- **Catálogos como tablas:** `DocumentType` y `Role` son modelos Prisma, nunca enums de TypeScript. Ambos incluyen `code` (string corto) y `name` (display).
- **Tipos compartidos:** los DTOs cruzados entre `apps/api` y `apps/web` viven en `packages/shared-types`. Ninguna app define su propia copia.
- **Password hashing:** Argon2id vía `argon2` (npm). Nunca bcrypt, nunca SHA plano.
- **JWT lifetimes:** access token 15 minutos, refresh token 7 días. `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET` son variables distintas.
- **Versiones pinneadas:** Node 20.x y pnpm 9.x, declaradas en `packageManager` y `engines` del `package.json` raíz.
- **Convención de identificadores:** nombres de entidades en inglés (`Clinic`, `Branch`, `User`), rutas y códigos de rol en español (`ADMIN`, `DENTISTA`, `/panel`, `/login`) — sigue lo del doc de arquitectura.
- **UUIDs (`cuid()`) como IDs primarios** en todos los modelos.

---

## File Structure

Ficheros que se crean en F0, con su responsabilidad:

**Raíz del monorepo:**
- `package.json` — workspaces pnpm, scripts turbo, versión pinneada.
- `pnpm-workspace.yaml` — declara `apps/*` y `packages/*`.
- `turbo.json` — pipeline de build/dev/test/lint.
- `.gitignore` — node_modules, dist, .env, .next.
- `.env.example` — plantilla de variables (DB, JWT secrets, puertos).
- `docker-compose.yml` — postgres, redis, api, web (los dos últimos se agregan en Task 13).
- `README.md` — instrucciones para levantar el proyecto.

**`packages/shared-types/`:**
- `package.json` — paquete workspace `@muelitas/shared-types`.
- `src/index.ts` — barrel export.
- `src/auth.ts` — DTOs de login/refresh/me.
- `src/catalogs.ts` — DTOs de catálogos (DocumentType).
- `tsconfig.json` — config TS del paquete.

**`packages/config/`:**
- `eslint-preset.js` — reglas ESLint base.
- `tsconfig.base.json` — config TS base heredada por apps.

**`apps/api/` (NestJS):**
- `package.json`, `nest-cli.json`, `tsconfig.json`.
- `prisma/schema.prisma` — modelos de F0.
- `prisma/seed.ts` — carga catálogos + ADMIN.
- `src/main.ts` — bootstrap Nest + CORS + ValidationPipe.
- `src/app.module.ts` — módulo raíz.
- `src/health/health.controller.ts` — GET `/health`.
- `src/prisma/prisma.module.ts` + `prisma.service.ts` — servicio Prisma global.
- `src/catalogs/catalogs.module.ts` + `catalogs.controller.ts` + `catalogs.service.ts` — GET `/document-types`.
- `src/auth/auth.module.ts` + `auth.controller.ts` + `auth.service.ts` — login, me, refresh.
- `src/auth/strategies/jwt.strategy.ts` — Passport JWT strategy.
- `src/auth/guards/jwt-auth.guard.ts` — guard reutilizable.
- `src/auth/decorators/current-user.decorator.ts` — decorator `@CurrentUser()`.
- `src/auth/dto/*.ts` — DTOs con class-validator (heredan de shared-types).
- `test/*.e2e-spec.ts` — tests e2e con supertest.
- `Dockerfile` — imagen multi-stage.

**`apps/web/` (Next.js 14 App Router):**
- `package.json`, `next.config.mjs`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`.
- `src/app/layout.tsx` — root layout con Tailwind.
- `src/app/(auth)/login/page.tsx` — formulario de login.
- `src/app/(dashboard)/panel/page.tsx` — pantalla protegida.
- `src/app/api/auth/login/route.ts` — proxy que llama al backend y set cookies httpOnly.
- `src/app/api/auth/logout/route.ts` — borra cookies.
- `src/middleware.ts` — protege `(dashboard)`.
- `src/lib/api-client.ts` — cliente fetch tipado.
- `src/lib/env.ts` — validación de env vars.
- `Dockerfile` — imagen multi-stage.

**`e2e/`:**
- `package.json`, `playwright.config.ts`.
- `tests/smoke.spec.ts` — login → panel → verifica saludo.

---

### Task 1: Monorepo scaffold (pnpm workspaces + Turbo + shared packages)

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `README.md`
- Create: `packages/shared-types/package.json`
- Create: `packages/shared-types/tsconfig.json`
- Create: `packages/shared-types/src/index.ts`
- Create: `packages/config/package.json`
- Create: `packages/config/tsconfig.base.json`
- Create: `packages/config/eslint-preset.js`

**Interfaces:**
- Produces: workspace `@muelitas/shared-types` (empty barrel), workspace `@muelitas/config` (tsconfig base + eslint preset).

- [ ] **Step 1: Escribir `package.json` raíz**

```json
{
  "name": "citas-muelitas",
  "private": true,
  "version": "0.0.0",
  "packageManager": "pnpm@9.12.0",
  "engines": {
    "node": ">=20.10.0",
    "pnpm": ">=9.0.0"
  },
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "lint": "turbo run lint",
    "test": "turbo run test",
    "typecheck": "turbo run typecheck"
  },
  "devDependencies": {
    "turbo": "^2.1.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Escribir `pnpm-workspace.yaml`**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 3: Escribir `turbo.json`**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": { "outputs": [] },
    "test": { "outputs": [], "dependsOn": ["^build"] },
    "typecheck": { "outputs": [], "dependsOn": ["^build"] }
  }
}
```

- [ ] **Step 4: Escribir `.gitignore`**

```
node_modules/
dist/
.next/
.turbo/
*.log
.env
.env.local
.DS_Store
coverage/
playwright-report/
test-results/
```

- [ ] **Step 5: Escribir `.env.example`**

```
# Database
DATABASE_URL="postgresql://muelitas:muelitas@localhost:5432/muelitas?schema=public"

# Redis (para fases futuras)
REDIS_URL="redis://localhost:6379"

# JWT
JWT_ACCESS_SECRET="change-me-access-super-secret-min-32-chars"
JWT_REFRESH_SECRET="change-me-refresh-super-secret-min-32-chars"
JWT_ACCESS_TTL="15m"
JWT_REFRESH_TTL="7d"

# API
API_PORT=3001
API_CORS_ORIGIN="http://localhost:3000"

# Web
WEB_PORT=3000
NEXT_PUBLIC_API_URL="http://localhost:3001"
API_URL_INTERNAL="http://localhost:3001"

# Seed / ADMIN inicial
SEED_ADMIN_DOCUMENT_TYPE="DNI"
SEED_ADMIN_DOCUMENT_NUMBER="12345678"
SEED_ADMIN_PASSWORD="Admin.Muelitas.2026"
SEED_ADMIN_FIRST_NAME="Admin"
SEED_ADMIN_LAST_NAME="Demo"
```

- [ ] **Step 6: Escribir `README.md` mínimo**

```markdown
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
```

- [ ] **Step 7: Escribir `packages/shared-types/package.json`**

```json
{
  "name": "@muelitas/shared-types",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 8: Escribir `packages/shared-types/tsconfig.json`**

```json
{
  "extends": "../config/tsconfig.base.json",
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 9: Escribir `packages/shared-types/src/index.ts` (barrel vacío por ahora)**

```typescript
export {};
```

- [ ] **Step 10: Escribir `packages/config/package.json`**

```json
{
  "name": "@muelitas/config",
  "version": "0.0.0",
  "private": true,
  "main": "./eslint-preset.js"
}
```

- [ ] **Step 11: Escribir `packages/config/tsconfig.base.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "moduleResolution": "node",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "resolveJsonModule": true,
    "isolatedModules": true
  }
}
```

- [ ] **Step 12: Escribir `packages/config/eslint-preset.js`**

```javascript
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  plugins: ["@typescript-eslint"],
  env: { node: true, es2022: true },
  rules: {
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }]
  }
};
```

- [ ] **Step 13: Ejecutar `pnpm install` para materializar workspaces**

Run: `pnpm install`
Expected: sin errores, aparece `pnpm-lock.yaml` en la raíz y `node_modules/` con symlinks a los paquetes workspace.

- [ ] **Step 14: Commit**

```bash
git add package.json pnpm-workspace.yaml turbo.json .gitignore .env.example README.md packages/
git commit -m "chore: scaffold pnpm+turbo monorepo with shared-types and config packages"
```

---

### Task 2: Docker Compose con Postgres 16 + Redis 7

**Files:**
- Create: `docker-compose.yml`

**Interfaces:**
- Produces: Postgres accesible en `localhost:5432` con user/password/db `muelitas/muelitas/muelitas`; Redis en `localhost:6379`. Volumes nombrados `pg_data` y `redis_data` para persistencia entre reinicios.

- [ ] **Step 1: Escribir `docker-compose.yml`**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: muelitas_postgres
    environment:
      POSTGRES_USER: muelitas
      POSTGRES_PASSWORD: muelitas
      POSTGRES_DB: muelitas
    ports:
      - "5432:5432"
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U muelitas -d muelitas"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: muelitas_redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  pg_data:
  redis_data:
```

- [ ] **Step 2: Levantar los servicios**

Run: `docker compose up -d postgres redis`
Expected: dos contenedores en estado `healthy` tras ~10 segundos. `docker compose ps` los lista con status `Up (healthy)`.

- [ ] **Step 3: Verificar Postgres desde el host**

Run: `docker exec muelitas_postgres psql -U muelitas -d muelitas -c "SELECT 1 AS ok;"`
Expected: salida contiene una fila con `ok = 1`.

- [ ] **Step 4: Verificar Redis**

Run: `docker exec muelitas_redis redis-cli PING`
Expected: `PONG`.

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml
git commit -m "chore: add docker-compose for postgres and redis"
```

---

### Task 3: NestJS API bootstrap con `/health` (TDD)

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/nest-cli.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/tsconfig.build.json`
- Create: `apps/api/src/main.ts`
- Create: `apps/api/src/app.module.ts`
- Create: `apps/api/src/health/health.controller.ts`
- Create: `apps/api/test/health.e2e-spec.ts`
- Create: `apps/api/test/jest-e2e.json`

**Interfaces:**
- Produces: HTTP `GET /health` → `{ "status": "ok" }` en `localhost:3001`.

- [ ] **Step 1: Escribir `apps/api/package.json`**

```json
{
  "name": "@muelitas/api",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "dev": "nest start --watch",
    "start:prod": "node dist/main.js",
    "lint": "eslint \"src/**/*.ts\"",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "jest",
    "test:e2e": "jest --config test/jest-e2e.json"
  },
  "dependencies": {
    "@muelitas/shared-types": "workspace:*",
    "@nestjs/common": "^10.3.0",
    "@nestjs/core": "^10.3.0",
    "@nestjs/platform-express": "^10.3.0",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "reflect-metadata": "^0.2.1",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@muelitas/config": "workspace:*",
    "@nestjs/cli": "^10.3.0",
    "@nestjs/schematics": "^10.1.0",
    "@nestjs/testing": "^10.3.0",
    "@types/express": "^4.17.21",
    "@types/jest": "^29.5.12",
    "@types/node": "^20.11.0",
    "@types/supertest": "^6.0.2",
    "jest": "^29.7.0",
    "supertest": "^6.3.4",
    "ts-jest": "^29.1.2",
    "ts-node": "^10.9.2",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Escribir `apps/api/nest-cli.json`**

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

- [ ] **Step 3: Escribir `apps/api/tsconfig.json`**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "baseUrl": "./",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "sourceMap": true
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

- [ ] **Step 4: Escribir `apps/api/tsconfig.build.json`**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

- [ ] **Step 5: Escribir `apps/api/test/jest-e2e.json`**

```json
{
  "moduleFileExtensions": ["js", "json", "ts"],
  "rootDir": ".",
  "testEnvironment": "node",
  "testRegex": ".e2e-spec.ts$",
  "transform": { "^.+\\.(t|j)s$": "ts-jest" }
}
```

- [ ] **Step 6: Instalar dependencias del workspace**

Run: `pnpm install`
Expected: instala nest, jest, etc. sin errores.

- [ ] **Step 7: Escribir el test e2e failing `apps/api/test/health.e2e-spec.ts`**

```typescript
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { AppModule } from "../src/app.module";

describe("HealthController (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /health returns { status: 'ok' }", async () => {
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
```

- [ ] **Step 8: Ejecutar el test para verificar que falla**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: FAIL — el módulo `../src/app.module` no existe todavía.

- [ ] **Step 9: Escribir `apps/api/src/health/health.controller.ts`**

```typescript
import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  check(): { status: "ok" } {
    return { status: "ok" };
  }
}
```

- [ ] **Step 10: Escribir `apps/api/src/app.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";

@Module({
  controllers: [HealthController],
})
export class AppModule {}
```

- [ ] **Step 11: Escribir `apps/api/src/main.ts`**

```typescript
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({
    origin: process.env.API_CORS_ORIGIN ?? "http://localhost:3000",
    credentials: true,
  });
  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);
  console.log(`API listening on http://localhost:${port}`);
}

bootstrap();
```

- [ ] **Step 12: Ejecutar el test para verificar que pasa**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS — 1 test pasado.

- [ ] **Step 13: Arrancar el API y verificar manualmente**

Run: `pnpm --filter @muelitas/api dev` (en una terminal) y en otra `curl http://localhost:3001/health`
Expected: `{"status":"ok"}`. Detener con Ctrl+C.

- [ ] **Step 14: Commit**

```bash
git add apps/api/
git commit -m "feat(api): bootstrap NestJS with /health endpoint and e2e test"
```

---

### Task 4: Prisma schema para F0 (Clinic, Branch, DocumentType, Role, User, Session)

**Files:**
- Modify: `apps/api/package.json` (agregar prisma)
- Create: `apps/api/prisma/schema.prisma`

**Interfaces:**
- Produces: modelos Prisma disponibles vía `@prisma/client` para las tareas siguientes. Compuestos únicos: `User(clinicId, documentTypeId, documentNumber)`.

- [ ] **Step 1: Agregar dependencias Prisma a `apps/api/package.json`**

Editar el bloque `dependencies` para incluir:
```json
"@prisma/client": "^5.19.0",
"argon2": "^0.41.0"
```
Editar el bloque `devDependencies` para incluir:
```json
"prisma": "^5.19.0"
```
Editar el bloque `scripts` para agregar:
```json
"prisma:generate": "prisma generate",
"prisma:migrate": "prisma migrate dev",
"prisma:seed": "prisma db seed"
```
Agregar al final del `package.json` la clave:
```json
"prisma": {
  "seed": "ts-node prisma/seed.ts"
}
```

- [ ] **Step 2: Instalar**

Run: `pnpm install`
Expected: instala prisma, @prisma/client, argon2.

- [ ] **Step 3: Escribir `apps/api/prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Clinic {
  id        String   @id @default(cuid())
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  branches Branch[]
  users    User[]

  @@map("clinics")
}

model Branch {
  id        String   @id @default(cuid())
  clinicId  String
  name      String
  address   String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  clinic Clinic @relation(fields: [clinicId], references: [id], onDelete: Cascade)
  users  User[]

  @@map("branches")
}

model DocumentType {
  id        String   @id @default(cuid())
  code      String   @unique
  name      String
  active    Boolean  @default(true)
  createdAt DateTime @default(now())

  users User[]

  @@map("document_types")
}

model Role {
  id          String   @id @default(cuid())
  code        String   @unique
  name        String
  description String?
  createdAt   DateTime @default(now())

  users User[]

  @@map("roles")
}

model User {
  id             String   @id @default(cuid())
  clinicId       String
  branchId       String?
  documentTypeId String
  documentNumber String
  passwordHash   String
  roleId         String
  firstName      String
  lastName       String
  email          String?
  active         Boolean  @default(true)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  clinic       Clinic       @relation(fields: [clinicId], references: [id])
  branch       Branch?      @relation(fields: [branchId], references: [id])
  documentType DocumentType @relation(fields: [documentTypeId], references: [id])
  role         Role         @relation(fields: [roleId], references: [id])
  sessions     Session[]

  @@unique([clinicId, documentTypeId, documentNumber], name: "user_document_unique")
  @@index([clinicId])
  @@index([branchId])
  @@map("users")
}

model Session {
  id                String   @id @default(cuid())
  userId            String
  refreshTokenHash  String
  userAgent         String?
  ipAddress         String?
  expiresAt         DateTime
  revokedAt         DateTime?
  createdAt         DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("sessions")
}
```

- [ ] **Step 4: Copiar `.env.example` a `.env` (raíz)**

Run: `cp .env.example .env`
Expected: archivo `.env` existe.

- [ ] **Step 5: Ejecutar migración inicial**

Run: `pnpm --filter @muelitas/api prisma migrate dev --name init`
Expected: crea `prisma/migrations/<timestamp>_init/migration.sql`. Muestra "Your database is now in sync with your schema."

- [ ] **Step 6: Verificar que las tablas existen**

Run: `docker exec muelitas_postgres psql -U muelitas -d muelitas -c "\dt"`
Expected: lista de tablas incluye `clinics`, `branches`, `document_types`, `roles`, `users`, `sessions`, `_prisma_migrations`.

- [ ] **Step 7: Commit**

```bash
git add apps/api/package.json apps/api/prisma/ pnpm-lock.yaml
git commit -m "feat(api): add prisma schema with core F0 models and initial migration"
```

---

### Task 5: PrismaService (módulo global) + Seed de catálogos + ADMIN

**Files:**
- Create: `apps/api/src/prisma/prisma.module.ts`
- Create: `apps/api/src/prisma/prisma.service.ts`
- Modify: `apps/api/src/app.module.ts` (importar PrismaModule)
- Create: `apps/api/prisma/seed.ts`

**Interfaces:**
- Consumes: modelos Prisma de Task 4.
- Produces: `PrismaService` inyectable globalmente. Al ejecutar el seed, quedan en BD: 4 DocumentTypes (DNI, CE, PASAPORTE, RUC), 4 Roles (ADMIN, DENTISTA, RECEPCION, ASISTENTE), 1 Clinic "Clínica Demo Muelitas", 1 Branch "Sede Principal", 1 User ADMIN.

- [ ] **Step 1: Escribir `apps/api/src/prisma/prisma.service.ts`**

```typescript
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

- [ ] **Step 2: Escribir `apps/api/src/prisma/prisma.module.ts`**

```typescript
import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

- [ ] **Step 3: Actualizar `apps/api/src/app.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [PrismaModule],
  controllers: [HealthController],
})
export class AppModule {}
```

- [ ] **Step 4: Escribir `apps/api/prisma/seed.ts`**

```typescript
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  const documentTypes = [
    { code: "DNI", name: "Documento Nacional de Identidad" },
    { code: "CE", name: "Carnet de Extranjería" },
    { code: "PASAPORTE", name: "Pasaporte" },
    { code: "RUC", name: "Registro Único de Contribuyente" },
  ];
  for (const dt of documentTypes) {
    await prisma.documentType.upsert({
      where: { code: dt.code },
      update: {},
      create: dt,
    });
  }

  const roles = [
    { code: "ADMIN", name: "Administrador", description: "Acceso total al sistema" },
    { code: "DENTISTA", name: "Dentista", description: "Personal clínico odontológico" },
    { code: "RECEPCION", name: "Recepción", description: "Alta de pacientes y agenda" },
    { code: "ASISTENTE", name: "Asistente", description: "Apoyo al flujo de atención" },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: {},
      create: r,
    });
  }

  const clinic = await prisma.clinic.upsert({
    where: { id: "seed-clinic-demo" },
    update: {},
    create: { id: "seed-clinic-demo", name: "Clínica Demo Muelitas" },
  });

  const branch = await prisma.branch.upsert({
    where: { id: "seed-branch-principal" },
    update: {},
    create: {
      id: "seed-branch-principal",
      clinicId: clinic.id,
      name: "Sede Principal",
      address: "Av. Demo 123, Lima",
    },
  });

  const adminDocType = await prisma.documentType.findUniqueOrThrow({
    where: { code: process.env.SEED_ADMIN_DOCUMENT_TYPE ?? "DNI" },
  });
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });

  const passwordHash = await argon2.hash(
    process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026",
    { type: argon2.argon2id }
  );

  await prisma.user.upsert({
    where: {
      user_document_unique: {
        clinicId: clinic.id,
        documentTypeId: adminDocType.id,
        documentNumber: process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678",
      },
    },
    update: {},
    create: {
      clinicId: clinic.id,
      branchId: branch.id,
      documentTypeId: adminDocType.id,
      documentNumber: process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678",
      passwordHash,
      roleId: adminRole.id,
      firstName: process.env.SEED_ADMIN_FIRST_NAME ?? "Admin",
      lastName: process.env.SEED_ADMIN_LAST_NAME ?? "Demo",
      email: "admin@muelitas.local",
    },
  });

  console.log("Seed completado.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 5: Ejecutar el seed**

Run: `pnpm --filter @muelitas/api prisma:seed`
Expected: imprime "Seed completado." sin errores.

- [ ] **Step 6: Verificar en BD**

Run: `docker exec muelitas_postgres psql -U muelitas -d muelitas -c "SELECT u.\"documentNumber\", r.code AS role, c.name AS clinic FROM users u JOIN roles r ON r.id = u.\"roleId\" JOIN clinics c ON c.id = u.\"clinicId\";"`
Expected: 1 fila con `documentNumber=12345678`, `role=ADMIN`, `clinic=Clínica Demo Muelitas`.

- [ ] **Step 7: Verificar que el e2e de /health sigue pasando**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/prisma/seed.ts apps/api/src/
git commit -m "feat(api): add PrismaService global module and seed with catalogs + ADMIN"
```

---

### Task 6: DTOs de auth en `packages/shared-types`

**Files:**
- Create: `packages/shared-types/src/auth.ts`
- Create: `packages/shared-types/src/catalogs.ts`
- Modify: `packages/shared-types/src/index.ts`

**Interfaces:**
- Produces:
  - `LoginRequest = { documentTypeCode: string; documentNumber: string; password: string }`
  - `LoginResponse = { accessToken: string; refreshToken: string }`
  - `RefreshRequest = { refreshToken: string }`
  - `MeResponse = { id: string; documentType: { code: string; name: string }; documentNumber: string; firstName: string; lastName: string; role: { code: string; name: string }; clinic: { id: string; name: string }; branch: { id: string; name: string } | null }`
  - `DocumentTypeDto = { id: string; code: string; name: string }`

- [ ] **Step 1: Escribir `packages/shared-types/src/auth.ts`**

```typescript
export interface LoginRequest {
  documentTypeCode: string;
  documentNumber: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface MeResponse {
  id: string;
  documentType: { code: string; name: string };
  documentNumber: string;
  firstName: string;
  lastName: string;
  role: { code: string; name: string };
  clinic: { id: string; name: string };
  branch: { id: string; name: string } | null;
}
```

- [ ] **Step 2: Escribir `packages/shared-types/src/catalogs.ts`**

```typescript
export interface DocumentTypeDto {
  id: string;
  code: string;
  name: string;
}
```

- [ ] **Step 3: Actualizar `packages/shared-types/src/index.ts`**

```typescript
export * from "./auth";
export * from "./catalogs";
```

- [ ] **Step 4: Verificar typecheck**

Run: `pnpm --filter @muelitas/shared-types typecheck`
Expected: sin errores.

- [ ] **Step 5: Commit**

```bash
git add packages/shared-types/
git commit -m "feat(shared-types): add auth and catalogs DTOs"
```

---

### Task 7: GET `/document-types` público (TDD)

**Files:**
- Create: `apps/api/src/catalogs/catalogs.service.ts`
- Create: `apps/api/src/catalogs/catalogs.controller.ts`
- Create: `apps/api/src/catalogs/catalogs.module.ts`
- Modify: `apps/api/src/app.module.ts` (importar CatalogsModule)
- Create: `apps/api/test/catalogs.e2e-spec.ts`

**Interfaces:**
- Consumes: `PrismaService` (Task 5), `DocumentTypeDto` (Task 6).
- Produces: `GET /document-types` → `DocumentTypeDto[]` (solo `active=true`, ordenados por code).

- [ ] **Step 1: Escribir el test failing `apps/api/test/catalogs.e2e-spec.ts`**

```typescript
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

describe("CatalogsController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /document-types returns active document types sorted by code", async () => {
    const res = await request(app.getHttpServer()).get("/document-types");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const codes = res.body.map((d: { code: string }) => d.code);
    expect(codes).toEqual(["CE", "DNI", "PASAPORTE", "RUC"]);
    for (const dt of res.body) {
      expect(dt).toEqual({
        id: expect.any(String),
        code: expect.any(String),
        name: expect.any(String),
      });
    }
  });

  it("GET /document-types excludes inactive types", async () => {
    const dt = await prisma.documentType.findUniqueOrThrow({ where: { code: "RUC" } });
    await prisma.documentType.update({ where: { id: dt.id }, data: { active: false } });
    try {
      const res = await request(app.getHttpServer()).get("/document-types");
      const codes = res.body.map((d: { code: string }) => d.code);
      expect(codes).not.toContain("RUC");
    } finally {
      await prisma.documentType.update({ where: { id: dt.id }, data: { active: true } });
    }
  });
});
```

- [ ] **Step 2: Ejecutar el test para verificar que falla**

Run: `pnpm --filter @muelitas/api test:e2e -- catalogs`
Expected: FAIL — endpoint no existe (404) o módulo no encontrado.

- [ ] **Step 3: Escribir `apps/api/src/catalogs/catalogs.service.ts`**

```typescript
import { Injectable } from "@nestjs/common";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CatalogsService {
  constructor(private readonly prisma: PrismaService) {}

  async listDocumentTypes(): Promise<DocumentTypeDto[]> {
    const rows = await this.prisma.documentType.findMany({
      where: { active: true },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    });
    return rows;
  }
}
```

- [ ] **Step 4: Escribir `apps/api/src/catalogs/catalogs.controller.ts`**

```typescript
import { Controller, Get } from "@nestjs/common";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { CatalogsService } from "./catalogs.service";

@Controller("document-types")
export class CatalogsController {
  constructor(private readonly catalogs: CatalogsService) {}

  @Get()
  list(): Promise<DocumentTypeDto[]> {
    return this.catalogs.listDocumentTypes();
  }
}
```

- [ ] **Step 5: Escribir `apps/api/src/catalogs/catalogs.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { CatalogsController } from "./catalogs.controller";
import { CatalogsService } from "./catalogs.service";

@Module({
  controllers: [CatalogsController],
  providers: [CatalogsService],
})
export class CatalogsModule {}
```

- [ ] **Step 6: Actualizar `apps/api/src/app.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { CatalogsModule } from "./catalogs/catalogs.module";

@Module({
  imports: [PrismaModule, CatalogsModule],
  controllers: [HealthController],
})
export class AppModule {}
```

- [ ] **Step 7: Ejecutar los tests para verificar que pasan**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS — 3 tests pasados (health + 2 de catalogs).

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/catalogs/ apps/api/src/app.module.ts apps/api/test/catalogs.e2e-spec.ts
git commit -m "feat(api): add GET /document-types endpoint"
```

---

### Task 8: POST `/auth/login` (TDD)

**Files:**
- Modify: `apps/api/package.json` (agregar @nestjs/jwt, @nestjs/passport, passport, passport-jwt)
- Create: `apps/api/src/auth/dto/login.dto.ts`
- Create: `apps/api/src/auth/auth.service.ts`
- Create: `apps/api/src/auth/auth.controller.ts`
- Create: `apps/api/src/auth/auth.module.ts`
- Modify: `apps/api/src/app.module.ts` (importar AuthModule)
- Create: `apps/api/test/auth-login.e2e-spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `LoginRequest`/`LoginResponse` de shared-types.
- Produces: `POST /auth/login` con body `LoginRequest` → 200 `LoginResponse`, 401 en credenciales inválidas. Registra `Session` con `refreshTokenHash = argon2(refreshToken)`.

- [ ] **Step 1: Agregar dependencias a `apps/api/package.json`**

En `dependencies` agregar:
```json
"@nestjs/config": "^3.2.0",
"@nestjs/jwt": "^10.2.0",
"@nestjs/passport": "^10.0.3",
"passport": "^0.7.0",
"passport-jwt": "^4.0.1"
```
En `devDependencies` agregar:
```json
"@types/passport-jwt": "^4.0.1"
```

Run: `pnpm install`
Expected: instalación sin errores.

- [ ] **Step 2: Escribir el test failing `apps/api/test/auth-login.e2e-spec.ts`**

```typescript
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { AppModule } from "../src/app.module";

describe("AuthController - login (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= "test-access-secret-min-32-chars-xxxxxxxx";
    process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret-min-32-chars-xxxxxxxx";
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("POST /auth/login returns tokens for valid ADMIN credentials", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: "12345678",
        password: "Admin.Muelitas.2026",
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
    });
    expect(res.body.accessToken.split(".")).toHaveLength(3);
  });

  it("POST /auth/login returns 401 on wrong password", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: "12345678",
        password: "wrong-password",
      });
    expect(res.status).toBe(401);
  });

  it("POST /auth/login returns 401 on unknown document", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: "00000000",
        password: "whatever",
      });
    expect(res.status).toBe(401);
  });

  it("POST /auth/login returns 400 when body is missing fields", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI" });
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 3: Ejecutar test para verificar que falla**

Run: `pnpm --filter @muelitas/api test:e2e -- auth-login`
Expected: FAIL — `/auth/login` no existe.

- [ ] **Step 4: Escribir `apps/api/src/auth/dto/login.dto.ts`**

```typescript
import { IsString, MinLength } from "class-validator";
import type { LoginRequest } from "@muelitas/shared-types";

export class LoginDto implements LoginRequest {
  @IsString()
  @MinLength(1)
  documentTypeCode!: string;

  @IsString()
  @MinLength(1)
  documentNumber!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}
```

- [ ] **Step 5: Escribir `apps/api/src/auth/auth.service.ts`**

```typescript
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import type { LoginRequest, LoginResponse } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(input: LoginRequest): Promise<LoginResponse> {
    const docType = await this.prisma.documentType.findUnique({
      where: { code: input.documentTypeCode },
    });
    if (!docType) throw new UnauthorizedException("Credenciales inválidas");

    const user = await this.prisma.user.findFirst({
      where: {
        documentTypeId: docType.id,
        documentNumber: input.documentNumber,
        active: true,
      },
    });
    if (!user) throw new UnauthorizedException("Credenciales inválidas");

    const passwordOk = await argon2.verify(user.passwordHash, input.password);
    if (!passwordOk) throw new UnauthorizedException("Credenciales inválidas");

    return this.issueTokens(user.id);
  }

  async issueTokens(userId: string): Promise<LoginResponse> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, type: "access" },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: process.env.JWT_ACCESS_TTL ?? "15m",
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, type: "refresh" },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_REFRESH_TTL ?? "7d",
      },
    );
    const refreshTokenHash = await argon2.hash(refreshToken, { type: argon2.argon2id });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    await this.prisma.session.create({
      data: { userId, refreshTokenHash, expiresAt },
    });
    return { accessToken, refreshToken };
  }
}
```

- [ ] **Step 6: Escribir `apps/api/src/auth/auth.controller.ts`**

```typescript
import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import type { LoginResponse } from "@muelitas/shared-types";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.auth.login(dto);
  }
}
```

- [ ] **Step 7: Escribir `apps/api/src/auth/auth.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
```

- [ ] **Step 8: Actualizar `apps/api/src/app.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { CatalogsModule } from "./catalogs/catalogs.module";
import { AuthModule } from "./auth/auth.module";

@Module({
  imports: [PrismaModule, CatalogsModule, AuthModule],
  controllers: [HealthController],
})
export class AppModule {}
```

- [ ] **Step 9: Ejecutar tests**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS — todos los tests pasan (health + catalogs + 4 login).

- [ ] **Step 10: Commit**

```bash
git add apps/api/
git commit -m "feat(api): add POST /auth/login with JWT access+refresh and argon2"
```

---

### Task 9: JWT strategy + `GET /auth/me` protegido (TDD)

**Files:**
- Create: `apps/api/src/auth/strategies/jwt.strategy.ts`
- Create: `apps/api/src/auth/guards/jwt-auth.guard.ts`
- Create: `apps/api/src/auth/decorators/current-user.decorator.ts`
- Modify: `apps/api/src/auth/auth.service.ts` (agregar `getMe`)
- Modify: `apps/api/src/auth/auth.controller.ts` (agregar `/auth/me`)
- Modify: `apps/api/src/auth/auth.module.ts` (registrar JwtStrategy + PassportModule)
- Create: `apps/api/test/auth-me.e2e-spec.ts`

**Interfaces:**
- Consumes: JWT firmado por Task 8, `MeResponse` de shared-types.
- Produces: `GET /auth/me` con header `Authorization: Bearer <access>` → 200 `MeResponse`; 401 si falta/expiró el token. Decorador `@CurrentUser()` que inyecta el `userId` extraído del token.

- [ ] **Step 1: Escribir el test failing `apps/api/test/auth-me.e2e-spec.ts`**

```typescript
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { AppModule } from "../src/app.module";

async function loginAsAdmin(app: INestApplication): Promise<string> {
  const res = await request(app.getHttpServer())
    .post("/auth/login")
    .send({
      documentTypeCode: "DNI",
      documentNumber: "12345678",
      password: "Admin.Muelitas.2026",
    });
  return res.body.accessToken;
}

describe("AuthController - me (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= "test-access-secret-min-32-chars-xxxxxxxx";
    process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret-min-32-chars-xxxxxxxx";
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /auth/me without token returns 401", async () => {
    const res = await request(app.getHttpServer()).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("GET /auth/me with invalid token returns 401", async () => {
    const res = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", "Bearer not-a-real-jwt");
    expect(res.status).toBe(401);
  });

  it("GET /auth/me with valid access token returns user profile", async () => {
    const accessToken = await loginAsAdmin(app);
    const res = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: expect.any(String),
      documentType: { code: "DNI", name: expect.any(String) },
      documentNumber: "12345678",
      firstName: expect.any(String),
      lastName: expect.any(String),
      role: { code: "ADMIN", name: expect.any(String) },
      clinic: { id: expect.any(String), name: expect.any(String) },
    });
    expect(res.body.branch).not.toBeUndefined();
  });
});
```

- [ ] **Step 2: Ejecutar test — falla**

Run: `pnpm --filter @muelitas/api test:e2e -- auth-me`
Expected: FAIL — `/auth/me` no existe.

- [ ] **Step 3: Escribir `apps/api/src/auth/strategies/jwt.strategy.ts`**

```typescript
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";

interface AccessTokenPayload {
  sub: string;
  type: "access";
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET as string,
    });
  }

  validate(payload: AccessTokenPayload): { userId: string } {
    if (payload.type !== "access") throw new UnauthorizedException();
    return { userId: payload.sub };
  }
}
```

- [ ] **Step 4: Escribir `apps/api/src/auth/guards/jwt-auth.guard.ts`**

```typescript
import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
```

- [ ] **Step 5: Escribir `apps/api/src/auth/decorators/current-user.decorator.ts`**

```typescript
import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): { userId: string } => {
    const req = ctx.switchToHttp().getRequest<{ user: { userId: string } }>();
    return req.user;
  },
);
```

- [ ] **Step 6: Agregar `getMe` en `apps/api/src/auth/auth.service.ts`**

Al final de la clase `AuthService`, agregar:

```typescript
  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        documentType: true,
        role: true,
        clinic: true,
        branch: true,
      },
    });
    return {
      id: user.id,
      documentType: { code: user.documentType.code, name: user.documentType.name },
      documentNumber: user.documentNumber,
      firstName: user.firstName,
      lastName: user.lastName,
      role: { code: user.role.code, name: user.role.name },
      clinic: { id: user.clinic.id, name: user.clinic.name },
      branch: user.branch ? { id: user.branch.id, name: user.branch.name } : null,
    };
  }
```

- [ ] **Step 7: Agregar `/auth/me` en `apps/api/src/auth/auth.controller.ts`**

```typescript
import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import type { LoginResponse, MeResponse } from "@muelitas/shared-types";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { CurrentUser } from "./decorators/current-user.decorator";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.auth.login(dto);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: { userId: string }): Promise<MeResponse> {
    return this.auth.getMe(user.userId);
  }
}
```

- [ ] **Step 8: Registrar PassportModule y JwtStrategy en `apps/api/src/auth/auth.module.ts`**

```typescript
import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtStrategy } from "./strategies/jwt.strategy";

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: "jwt" }),
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
```

- [ ] **Step 9: Ejecutar toda la suite e2e**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS — todos los tests pasan.

- [ ] **Step 10: Commit**

```bash
git add apps/api/src/auth/ apps/api/test/auth-me.e2e-spec.ts
git commit -m "feat(api): add JWT guard, CurrentUser decorator and GET /auth/me"
```

---

### Task 10: POST `/auth/refresh` con rotación (TDD)

**Files:**
- Modify: `apps/api/src/auth/dto/refresh.dto.ts` (crear)
- Modify: `apps/api/src/auth/auth.service.ts` (agregar `refresh`)
- Modify: `apps/api/src/auth/auth.controller.ts` (agregar POST `/auth/refresh`)
- Create: `apps/api/test/auth-refresh.e2e-spec.ts`

**Interfaces:**
- Consumes: `refreshToken` emitido por `AuthService.issueTokens` (Task 8).
- Produces: `POST /auth/refresh` con body `{ refreshToken }` → 200 `LoginResponse` con tokens nuevos, y marca la `Session` previa como `revokedAt`. 401 si el refresh está revocado, expirado o no coincide con ninguna `Session`.

- [ ] **Step 1: Escribir el test failing `apps/api/test/auth-refresh.e2e-spec.ts`**

```typescript
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as request from "supertest";
import { AppModule } from "../src/app.module";

describe("AuthController - refresh (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET ??= "test-access-secret-min-32-chars-xxxxxxxx";
    process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret-min-32-chars-xxxxxxxx";
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function login() {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: "12345678",
        password: "Admin.Muelitas.2026",
      });
    return res.body as { accessToken: string; refreshToken: string };
  }

  it("POST /auth/refresh returns new pair of tokens", async () => {
    const { refreshToken } = await login();
    const res = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
    });
    expect(res.body.refreshToken).not.toEqual(refreshToken);
  });

  it("POST /auth/refresh with reused old refresh token returns 401", async () => {
    const { refreshToken } = await login();
    const first = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken });
    expect(first.status).toBe(200);
    const reused = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken });
    expect(reused.status).toBe(401);
  });

  it("POST /auth/refresh with invalid token returns 401", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: "not-a-real-jwt" });
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 2: Ejecutar test — falla**

Run: `pnpm --filter @muelitas/api test:e2e -- auth-refresh`
Expected: FAIL — `/auth/refresh` no existe.

- [ ] **Step 3: Escribir `apps/api/src/auth/dto/refresh.dto.ts`**

```typescript
import { IsString, MinLength } from "class-validator";
import type { RefreshRequest } from "@muelitas/shared-types";

export class RefreshDto implements RefreshRequest {
  @IsString()
  @MinLength(10)
  refreshToken!: string;
}
```

- [ ] **Step 4: Agregar `refresh` en `apps/api/src/auth/auth.service.ts`**

Al final de la clase `AuthService`, agregar:

```typescript
  async refresh(refreshToken: string): Promise<LoginResponse> {
    let payload: { sub: string; type: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException("Refresh inválido");
    }
    if (payload.type !== "refresh") throw new UnauthorizedException("Refresh inválido");

    const candidates = await this.prisma.session.findMany({
      where: { userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    let matched: { id: string } | null = null;
    for (const s of candidates) {
      if (await argon2.verify(s.refreshTokenHash, refreshToken)) {
        matched = { id: s.id };
        break;
      }
    }
    if (!matched) throw new UnauthorizedException("Refresh inválido");

    await this.prisma.session.update({
      where: { id: matched.id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(payload.sub);
  }
```

- [ ] **Step 5: Agregar POST `/auth/refresh` en `apps/api/src/auth/auth.controller.ts`**

Agregar el import de `RefreshDto` y este método al controller:

```typescript
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshDto): Promise<LoginResponse> {
    return this.auth.refresh(dto.refreshToken);
  }
```

- [ ] **Step 6: Ejecutar toda la suite e2e**

Run: `pnpm --filter @muelitas/api test:e2e`
Expected: PASS — todos los tests pasan (health, catalogs, login, me, refresh).

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/auth/ apps/api/test/auth-refresh.e2e-spec.ts
git commit -m "feat(api): add POST /auth/refresh with rotation and session revocation"
```

---

### Task 11: Next.js 14 scaffold con Tailwind + página `/login`

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/next.config.mjs`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/tailwind.config.ts`
- Create: `apps/web/postcss.config.mjs`
- Create: `apps/web/src/app/globals.css`
- Create: `apps/web/src/app/layout.tsx`
- Create: `apps/web/src/app/page.tsx`
- Create: `apps/web/src/lib/env.ts`
- Create: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/app/(auth)/login/page.tsx`
- Create: `apps/web/src/app/api/auth/login/route.ts`
- Create: `apps/web/next-env.d.ts` (auto-generado por Next)

**Interfaces:**
- Consumes: `POST /auth/login`, `GET /document-types` del API.
- Produces: página pública `/login` que autentica y guarda cookies httpOnly `access_token` y `refresh_token`.

- [ ] **Step 1: Escribir `apps/web/package.json`**

```json
{
  "name": "@muelitas/web",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "build": "next build",
    "dev": "next dev -p ${WEB_PORT:-3000}",
    "start": "next start -p ${WEB_PORT:-3000}",
    "lint": "next lint",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@muelitas/shared-types": "workspace:*",
    "next": "^14.2.5",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@muelitas/config": "workspace:*",
    "@types/node": "^20.11.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.19",
    "eslint": "^8.57.0",
    "eslint-config-next": "^14.2.5",
    "postcss": "^8.4.39",
    "tailwindcss": "^3.4.7",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Escribir `apps/web/next.config.mjs`**

```javascript
/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@muelitas/shared-types"],
};

export default nextConfig;
```

- [ ] **Step 3: Escribir `apps/web/tsconfig.json`**

```json
{
  "extends": "../../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "allowJs": true,
    "noEmit": true,
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "src/**/*.ts", "src/**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 4: Escribir `apps/web/tailwind.config.ts`**

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
export default config;
```

- [ ] **Step 5: Escribir `apps/web/postcss.config.mjs`**

```javascript
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

- [ ] **Step 6: Escribir `apps/web/src/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 7: Escribir `apps/web/src/app/layout.tsx`**

```tsx
import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Muelitas",
  description: "Sistema de gestión dental",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 8: Escribir `apps/web/src/app/page.tsx`**

```tsx
import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/panel");
}
```

Nota: el middleware (Task 12) redirige a `/login` si no hay cookie. Redirigir a `/panel` desde `/` hace que un usuario ya logueado no dé una vuelta innecesaria por `/login`.

- [ ] **Step 9: Escribir `apps/web/src/lib/env.ts`**

```typescript
export const env = {
  apiUrlInternal: process.env.API_URL_INTERNAL ?? "http://localhost:3001",
  apiUrlPublic: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001",
};
```

- [ ] **Step 10: Escribir `apps/web/src/lib/api-client.ts`**

```typescript
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { env } from "./env";

export async function fetchDocumentTypes(): Promise<DocumentTypeDto[]> {
  const res = await fetch(`${env.apiUrlPublic}/document-types`, { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudieron cargar los tipos de documento");
  return res.json();
}
```

- [ ] **Step 11: Escribir `apps/web/src/app/(auth)/login/page.tsx`**

```tsx
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { fetchDocumentTypes } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [docTypes, setDocTypes] = useState<DocumentTypeDto[]>([]);
  const [docTypeCode, setDocTypeCode] = useState<string>("");
  const [docNumber, setDocNumber] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchDocumentTypes()
      .then((rows) => {
        setDocTypes(rows);
        if (rows[0]) setDocTypeCode(rows[0].code);
      })
      .catch(() => setError("No se pudieron cargar los tipos de documento"));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentTypeCode: docTypeCode,
          documentNumber: docNumber,
          password,
        }),
      });
      if (!res.ok) {
        setError("Credenciales inválidas");
        return;
      }
      router.push("/panel");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-xl bg-white p-8 shadow-lg space-y-4"
      >
        <h1 className="text-2xl font-semibold">Muelitas</h1>
        <p className="text-sm text-slate-500">Ingresa con tu documento y contraseña.</p>

        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Tipo de documento</span>
          <select
            value={docTypeCode}
            onChange={(e) => setDocTypeCode(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2"
          >
            {docTypes.map((dt) => (
              <option key={dt.id} value={dt.code}>
                {dt.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Número de documento</span>
          <input
            value={docNumber}
            onChange={(e) => setDocNumber(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2"
            required
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">Contraseña</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2"
            required
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-slate-900 py-2 text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {loading ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 12: Escribir `apps/web/src/app/api/auth/login/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const body = await req.json();
  const apiRes = await fetch(`${env.apiUrlInternal}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!apiRes.ok) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: apiRes.status });
  }
  const { accessToken, refreshToken } = (await apiRes.json()) as {
    accessToken: string;
    refreshToken: string;
  };
  const res = NextResponse.json({ ok: true });
  res.cookies.set("access_token", accessToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 15,
    secure: process.env.NODE_ENV === "production",
  });
  res.cookies.set("refresh_token", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
```

- [ ] **Step 13: Instalar y verificar typecheck**

Run: `pnpm install && pnpm --filter @muelitas/web typecheck`
Expected: sin errores de TS.

- [ ] **Step 14: Prueba manual del login**

Terminal 1: `pnpm --filter @muelitas/api dev`
Terminal 2: `pnpm --filter @muelitas/web dev`
Navegar a `http://localhost:3000/login`. Elegir DNI, número `12345678`, password `Admin.Muelitas.2026`. Al enviar, la request va a `/api/auth/login` y el DevTools debe mostrar cookies `access_token` y `refresh_token` seteadas. Aún no existe `/panel` (siguiente task), se verá 404 — eso es esperado.

- [ ] **Step 15: Commit**

```bash
git add apps/web/ pnpm-lock.yaml
git commit -m "feat(web): scaffold Next.js with Tailwind and login page setting httpOnly cookies"
```

---

### Task 12: Middleware + página protegida `/panel` con `/auth/me`

**Files:**
- Create: `apps/web/src/middleware.ts`
- Create: `apps/web/src/lib/server-api.ts`
- Create: `apps/web/src/app/(dashboard)/layout.tsx`
- Create: `apps/web/src/app/(dashboard)/panel/page.tsx`
- Create: `apps/web/src/app/api/auth/logout/route.ts`

**Interfaces:**
- Consumes: cookies `access_token` seteadas por Task 11, endpoint `GET /auth/me` (Task 9).
- Produces: ruta `/panel` protegida (redirige a `/login` si no hay cookie), muestra "Hola {firstName lastName}. Sede activa: {branch.name}" o "sin sede asignada".

- [ ] **Step 1: Escribir `apps/web/src/middleware.ts`**

```typescript
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/api/auth/login"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon")) {
    return NextResponse.next();
  }
  const token = req.cookies.get("access_token");
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
```

- [ ] **Step 2: Escribir `apps/web/src/lib/server-api.ts`**

```typescript
import { cookies } from "next/headers";
import type { MeResponse } from "@muelitas/shared-types";
import { env } from "./env";

export async function fetchMe(): Promise<MeResponse | null> {
  const access = cookies().get("access_token")?.value;
  if (!access) return null;
  const res = await fetch(`${env.apiUrlInternal}/auth/me`, {
    headers: { Authorization: `Bearer ${access}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}
```

- [ ] **Step 3: Escribir `apps/web/src/app/(dashboard)/layout.tsx`**

```tsx
import type { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b bg-white px-6 py-3">
        <span className="font-semibold">Muelitas</span>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 4: Escribir `apps/web/src/app/(dashboard)/panel/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { fetchMe } from "@/lib/server-api";

export default async function PanelPage() {
  const me = await fetchMe();
  if (!me) redirect("/login");
  const branchLabel = me.branch ? me.branch.name : "sin sede asignada";
  return (
    <section className="rounded-xl bg-white p-6 shadow" data-testid="panel-greeting">
      <h1 className="text-xl font-semibold">
        Hola {me.firstName} {me.lastName}
      </h1>
      <p className="text-slate-600">
        Rol: <span className="font-medium">{me.role.name}</span>
      </p>
      <p className="text-slate-600">
        Sede activa: <span className="font-medium">{branchLabel}</span>
      </p>
    </section>
  );
}
```

- [ ] **Step 5: Escribir `apps/web/src/app/api/auth/logout/route.ts`**

```typescript
import { NextResponse } from "next/server";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("access_token");
  res.cookies.delete("refresh_token");
  return res;
}
```

- [ ] **Step 6: Prueba manual end-to-end**

Con `apps/api dev` y `apps/web dev` corriendo:
- Ir a `http://localhost:3000/panel` sin loguearse → redirige a `/login`.
- Loguearse con ADMIN → redirige a `/panel`.
- La página muestra "Hola Admin Demo. Rol: Administrador. Sede activa: Sede Principal".

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/
git commit -m "feat(web): add middleware, protected /panel and logout route"
```

---

### Task 13: Dockerize `api` + `web` y `docker-compose.yml` completo

**Files:**
- Create: `apps/api/Dockerfile`
- Create: `apps/api/.dockerignore`
- Create: `apps/web/Dockerfile`
- Create: `apps/web/.dockerignore`
- Modify: `docker-compose.yml`
- Modify: `apps/web/next.config.mjs` (output standalone)

**Interfaces:**
- Produces: `docker compose up` levanta postgres + redis + api + web. Web publicado en `http://localhost:3000`, API en `http://localhost:3001`.

- [ ] **Step 1: Escribir `apps/api/.dockerignore`**

```
node_modules
dist
.env
.env.local
*.log
test
```

- [ ] **Step 2: Escribir `apps/api/Dockerfile`**

Usa `pnpm deploy --prod` para generar un directorio self-contained con solo las dependencias runtime (sin symlinks a workspaces rotos).

```dockerfile
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @muelitas/api exec prisma generate
RUN pnpm --filter @muelitas/api build
RUN pnpm --filter @muelitas/api deploy --prod /out

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out/dist ./dist
COPY --from=build /out/prisma ./prisma
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
EXPOSE 3001
CMD ["node", "dist/main.js"]
```

- [ ] **Step 3: Escribir `apps/web/.dockerignore`**

```
node_modules
.next
.env
.env.local
*.log
```

- [ ] **Step 4: Actualizar `apps/web/next.config.mjs`**

```javascript
/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  transpilePackages: ["@muelitas/shared-types"],
};

export default nextConfig;
```

- [ ] **Step 5: Escribir `apps/web/Dockerfile`**

Next.js con `output: "standalone"` genera `.next/standalone/` que ya incluye node_modules resueltos (incluidos workspaces vía transpilePackages).

```dockerfile
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @muelitas/web build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
```

- [ ] **Step 6: Actualizar `docker-compose.yml`**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: muelitas_postgres
    environment:
      POSTGRES_USER: muelitas
      POSTGRES_PASSWORD: muelitas
      POSTGRES_DB: muelitas
    ports:
      - "5432:5432"
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U muelitas -d muelitas"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: muelitas_redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    container_name: muelitas_api
    environment:
      DATABASE_URL: postgresql://muelitas:muelitas@postgres:5432/muelitas?schema=public
      REDIS_URL: redis://redis:6379
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      JWT_ACCESS_TTL: 15m
      JWT_REFRESH_TTL: 7d
      API_PORT: 3001
      API_CORS_ORIGIN: http://localhost:3000
    ports:
      - "3001:3001"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    container_name: muelitas_web
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:3001
      API_URL_INTERNAL: http://api:3001
      WEB_PORT: 3000
    ports:
      - "3000:3000"
    depends_on:
      - api

volumes:
  pg_data:
  redis_data:
```

- [ ] **Step 7: Reconstruir imágenes**

Run: `docker compose build`
Expected: build de api y web sin errores.

- [ ] **Step 8: Levantar todo**

Run: `docker compose up -d`
Expected: 4 contenedores corriendo (`docker compose ps`).

- [ ] **Step 9: Correr migración y seed contra la BD del compose**

Run:
```
docker compose exec api npx prisma migrate deploy
docker compose exec api npx prisma db seed
```
Expected: migración aplicada, seed completado.

- [ ] **Step 10: Prueba manual end-to-end en el stack Docker**

Abrir `http://localhost:3000/login`. Loguearse con DNI/12345678/Admin.Muelitas.2026. Debe redirigir a `/panel` y mostrar el saludo con nombre y sede.

- [ ] **Step 11: Commit**

```bash
git add apps/api/Dockerfile apps/api/.dockerignore apps/web/Dockerfile apps/web/.dockerignore apps/web/next.config.mjs docker-compose.yml
git commit -m "chore: dockerize api and web, full docker-compose stack"
```

---

### Task 14: E2E smoke test con Playwright

**Files:**
- Create: `e2e/package.json`
- Create: `e2e/playwright.config.ts`
- Create: `e2e/tests/smoke.spec.ts`
- Create: `e2e/tsconfig.json`

**Interfaces:**
- Consumes: stack Docker levantado (Task 13) o dev servers corriendo.
- Produces: script `pnpm --filter @muelitas/e2e test` que ejecuta el smoke test.

- [ ] **Step 1: Escribir `e2e/package.json`**

```json
{
  "name": "@muelitas/e2e",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "test": "playwright test",
    "install-browsers": "playwright install --with-deps chromium"
  },
  "devDependencies": {
    "@playwright/test": "^1.46.0",
    "@types/node": "^20.11.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Escribir `e2e/tsconfig.json`**

```json
{
  "extends": "../packages/config/tsconfig.base.json",
  "compilerOptions": {
    "types": ["node"],
    "moduleResolution": "bundler"
  },
  "include": ["**/*.ts"]
}
```

- [ ] **Step 3: Escribir `e2e/playwright.config.ts`**

```typescript
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.WEB_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
```

- [ ] **Step 4: Escribir `e2e/tests/smoke.spec.ts`**

```typescript
import { test, expect } from "@playwright/test";

const ADMIN = {
  documentTypeCode: "DNI",
  documentNumber: process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678",
  password: process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026",
};

test("admin can log in and see greeting on /panel", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Tipo de documento").selectOption({ label: /DNI|Documento Nacional/ });
  await page.getByLabel("Número de documento").fill(ADMIN.documentNumber);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: /Ingresar/ }).click();
  await page.waitForURL("**/panel");
  const greeting = page.getByTestId("panel-greeting");
  await expect(greeting).toContainText("Hola");
  await expect(greeting).toContainText("Sede activa");
});

test("unauthenticated visitor is redirected from /panel to /login", async ({ page }) => {
  await page.context().clearCookies();
  const res = await page.goto("/panel");
  await expect(page).toHaveURL(/\/login$/);
  expect(res?.status()).toBeLessThan(400);
});
```

- [ ] **Step 5: Instalar y descargar navegadores Playwright**

Run: `pnpm install && pnpm --filter @muelitas/e2e install-browsers`
Expected: descarga Chromium y sus dependencias.

- [ ] **Step 6: Ejecutar el smoke test contra el stack corriendo**

Precondición: `docker compose up -d` con seed ya ejecutado.
Run: `pnpm --filter @muelitas/e2e test`
Expected: 2 tests pasados.

- [ ] **Step 7: Commit**

```bash
git add e2e/ pnpm-lock.yaml
git commit -m "test(e2e): add Playwright smoke test for login → panel"
```

---

## Cierre de F0

Al terminar Task 14, deben cumplirse los criterios de listo del spec:

- [x] `docker compose up` levanta postgres + redis + api + web en un comando.
- [x] ADMIN se loguea desde el navegador y ve una pantalla con su nombre y sede activa.
- [x] Prisma migra limpio y el seed carga la clínica + ADMIN de prueba.
- [x] Endpoint `/health` responde OK.
- [x] Tests unitarios/e2e del backend pasan.
- [x] Smoke test Playwright pasa.

Después de Task 14, el siguiente paso es preparar el plan de **F1 — Sedes, usuarios y roles** (incluyendo `StaffProfile`, `DentistProfile`, `Specialty`, `DentistSpecialty`) en un nuevo archivo dentro de `docs/superpowers/plans/`.
