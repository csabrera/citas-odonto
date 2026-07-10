# Deploy en Railway

Guía paso a paso para desplegar `citas-muelitas` en [Railway](https://railway.app).

## Arquitectura

Tres servicios en un mismo proyecto de Railway:

1. **PostgreSQL** — addon oficial de Railway
2. **`api`** — NestJS, servicio Docker apuntando a `apps/api/Dockerfile`
3. **`web`** — Next.js standalone, Docker apuntando a `apps/web/Dockerfile`

Ambos servicios comparten el mismo repositorio de GitHub (monorepo pnpm).
Al hacer push a `main`, Railway rebuild ambos automáticamente.

## Requisitos previos

- Repositorio en GitHub con el código (`https://github.com/csabrera/citas-odonto`)
- Cuenta en [Railway](https://railway.app) (plan Hobby o Pro)
- Base de datos vacía la primera vez — las migraciones se aplican al arrancar el api

## Paso 1 — Crear el proyecto y provisionar Postgres

1. En Railway: **New Project → Empty Project**.
2. **+ New → Database → Add PostgreSQL**.
3. Espera a que arranque. Aparece la variable `DATABASE_URL` automáticamente en el servicio Postgres.

## Paso 2 — Desplegar el API

1. **+ New → GitHub Repo → `csabrera/citas-odonto`**.
2. En el servicio recién creado → **Settings**:
   - **Service Name**: `api`
   - **Root Directory**: `citas-muelitas` (importante: el código vive en este subfolder del repo, no en la raíz)
   - **Config-as-Code Path**: `apps/api/railway.json`
3. **Variables** (Copy from → Postgres para tomar `DATABASE_URL`, luego añade las demás):
   ```
   DATABASE_URL          = <copiado de Postgres>
   JWT_ACCESS_SECRET     = <openssl rand -base64 48>
   JWT_REFRESH_SECRET    = <openssl rand -base64 48>
   JWT_ACCESS_TTL        = 15m
   JWT_REFRESH_TTL       = 7d
   API_CORS_ORIGIN       = https://web-production-XXXX.up.railway.app
   SEED_ADMIN_DOCUMENT_TYPE   = DNI
   SEED_ADMIN_DOCUMENT_NUMBER = <tu DNI real>
   SEED_ADMIN_PASSWORD        = <clave inicial fuerte>
   SEED_ADMIN_FIRST_NAME      = <tu nombre>
   SEED_ADMIN_LAST_NAME_PATERNAL = <apellido>
   ```
   `API_CORS_ORIGIN` puedes dejarla vacía por ahora y volver a llenarla tras crear el web (paso 3).
4. **Networking → Generate Domain** para tener una URL pública (ej. `api-production-xxxx.up.railway.app`).
5. **Deploy**. En los logs verás:
   ```
   Applying migration `20260708193552_init`
   ...
   API listening on port 3001
   ```
6. Ejecutar el seed una vez (opcional, si quieres crear el ADMIN inicial): abre el shell del servicio y corre:
   ```
   cd apps/api && npx prisma db seed
   ```
   (o crea temporalmente un ADMIN via Prisma Studio.)

## Paso 3 — Desplegar el Web

1. **+ New → GitHub Repo → mismo repo**.
2. En el servicio → **Settings**:
   - **Service Name**: `web`
   - **Root Directory**: `citas-muelitas`
   - **Config-as-Code Path**: `apps/web/railway.json`
3. **Variables**:
   ```
   NEXT_PUBLIC_API_URL   = https://<url-publica-del-api>.up.railway.app
   API_URL_INTERNAL      = http://api.railway.internal:3001
   ```
   `API_URL_INTERNAL` usa la red privada de Railway (más rápido, no cuenta como egress). Reemplaza `api` por el nombre exacto del servicio api si es diferente. El puerto es el que expone el Dockerfile del api (3001).
4. **Networking → Generate Domain**.
5. **Deploy**.

## Paso 4 — Ajustar CORS del API

Vuelve al servicio `api` → Variables → edita `API_CORS_ORIGIN`:
```
API_CORS_ORIGIN = https://<url-publica-del-web>.up.railway.app
```
Puedes poner varios dominios separados por coma (ej. staging + producción).
El servicio se redeploya solo.

## Paso 5 — Probar

1. Abre la URL pública del web.
2. Login con `SEED_ADMIN_DOCUMENT_NUMBER` + `SEED_ADMIN_PASSWORD`.
3. Al primer ingreso el sistema te obliga a cambiar la clave.
4. Configura la clínica en `/configuracion/apariencia` (nombre, colores).

## Variables de entorno resumen

Ver [`.env.example`](./.env.example) para la lista completa con descripciones.

## Migraciones futuras

- Cada `git push` a `main` rebuild ambos servicios.
- El api aplica `prisma migrate deploy` **al inicio de cada arranque** (idempotente).
- Nunca ejecutar `prisma migrate dev` contra producción — usar `migrate deploy`.

## Troubleshooting

- **API no arranca**: revisa logs del servicio, generalmente es `DATABASE_URL` mal configurada.
- **Web muestra 500 al hacer login**: verificar `NEXT_PUBLIC_API_URL` (visible al navegador) y `API_URL_INTERNAL` (server-side).
- **CORS blocked**: agrega la URL exacta del web en `API_CORS_ORIGIN` del api.
- **Prisma engine error**: la imagen base ya incluye `openssl` (Debian slim). Si aparece, verificar Dockerfile.

## Alternativa a Nixpacks

Los Dockerfiles evitan problemas comunes de detección automática con pnpm workspaces. Si prefieres Nixpacks:
- Borra los `railway.json` de cada app.
- En Railway, configura **Root Directory** = `apps/api` (o `apps/web`).
- Añade `NIXPACKS_INSTALL_CMD = pnpm install --frozen-lockfile` en Variables.

## Costos aproximados (Hobby plan)

- API (idle + tráfico bajo): ~$5/mes
- Web (SSR): ~$5/mes
- Postgres: ~$5/mes (incluye 500 MB)

Total: ~$15/mes para MVP con tráfico bajo.
