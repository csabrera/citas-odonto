# 🦷 citas-muelitas — Arquitectura y Estructura del Proyecto

> **Documento de arquitectura** · Sistema de gestión de pacientes para clínica dental
> Versión 1.0 · Propuesta de arquitecto de software senior · Sin código, solo estructura

---

## 1. Visión general

**citas-muelitas** es una aplicación web multi-rol para clínicas dentales que cubre 6 módulos funcionales:

| # | Módulo | Descripción breve |
|---|--------|-------------------|
| M1 | Autenticación | Login por tipo + número de documento y contraseña, con roles (RBAC) |
| M2 | Dashboard | Panel de indicadores para dentistas y colaboradores |
| M3 | Pacientes | Alta de pacientes, datos personales e historial clínico de atenciones |
| M4 | Servicios y flujo de atención | Catálogo de servicios/consultas y trazabilidad del flujo del paciente |
| M5 | Citas | Reserva, agenda y recordatorios de próximas citas vía WhatsApp |
| M6 | Reportes | Ventas e ingresos por día, mes y año, con visualizaciones interactivas |

**Nota sobre referencias:** Mitchell1 y ALLDATA son en realidad plataformas del rubro **automotriz** (gestión de talleres mecánicos), aunque su patrón "agenda + órdenes de trabajo + facturación + historial" es análogo. Para el dominio dental/médico, esta propuesta se basa en sistemas reales del sector (ver sección 6): **Open Dental** (open source, referencia principal), **OpenEMR**, **Dentrix**, **Dentalink/Softwaredentalink** (SaaS LATAM), **Odoo módulo Dental/Appointments** y **Cal.com** (motor de agendamiento open source).

### Tipos de documento de identidad (contexto Perú)

Además de **DNI** y **Carnet de Extranjería (CE)**, se recomienda soportar en el selector:

- **Pasaporte** — extranjeros no residentes.
- **PTP / CPP** (Carné de Permiso Temporal de Permanencia) — población migrante.
- **RUC** — solo para facturación a empresas (no para login de personas).
- **DNI de menor** — pacientes pediátricos (se registran como paciente, pero no tienen login; el apoderado es el usuario).

El catálogo debe modelarse como tabla (`document_types`) y no como enum rígido, para agregar tipos sin migraciones destructivas.

---

## 2. Stack tecnológico por capa

| Capa | Tecnología | Justificación |
|------|-----------|---------------|
| **Frontend** | **Next.js 14+ (React) + TypeScript** | SSR/CSR híbrido, App Router para layouts por rol, ecosistema maduro. TypeScript reduce errores en formularios clínicos complejos. |
| **UI / Diseño** | **Tailwind CSS + shadcn/ui + Framer Motion** | Permite el login "moderno e interactivo" solicitado (glassmorphism, micro-animaciones) y un design system consistente. shadcn/ui es el estándar actual para dashboards. |
| **Gráficas** | **Recharts / Tremor** | Dashboards y reportes interactivos (drill-down día → mes → año) sin licencias. |
| **Backend** | **NestJS (Node.js) + TypeScript** | Arquitectura modular (1 módulo Nest = 1 módulo funcional), inyección de dependencias, guards para RBAC, decoradores para validación. Comparte lenguaje con el frontend (menos fricción de equipo). |
| **ORM** | **Prisma** | Migraciones versionadas, tipado end-to-end con el frontend, ideal para el modelo relacional clínico. |
| **Base de datos** | **PostgreSQL 16** | Integridad referencial fuerte (historial clínico exige ACID), tipos JSONB para odontograma, particionado para tablas de transacciones (reportes anuales). Es la BD que usan OpenEMR y despliegues modernos de Open Dental (originalmente MySQL). |
| **Caché / colas** | **Redis + BullMQ** | Cola de envío de recordatorios WhatsApp (reintentos, programación T-24h y T-2h antes de la cita). |
| **Mensajería** | **WhatsApp Business Cloud API (Meta)** o **Twilio WhatsApp** | Meta Cloud API es la vía oficial y más económica; Twilio simplifica onboarding si no se quiere gestionar la verificación del número directamente. Plantillas HSM aprobadas para recordatorios. |
| **Autenticación** | **JWT (access + refresh) + Argon2** | Sesiones stateless por rol; Argon2 como hashing de contraseñas (estándar OWASP actual). |
| **Infraestructura** | **Docker Compose (dev) → VPS/AWS (prod), Nginx, GitHub Actions** | Reproducibilidad, CI/CD simple, escalable a contenedores gestionados si la clínica crece a multi-sede. |

**Alternativa conservadora:** Laravel 11 + Blade/Livewire + MySQL si el equipo es PHP; el árbol de directorios cambiaría, pero el modelo de datos y módulos se mantiene.

---

## 3. Árbol de directorios (monorepo)

```
citas-muelitas/
├── README.md
├── docker-compose.yml               # postgres, redis, api, web, worker
├── .env.example
├── package.json                     # workspaces (pnpm)
├── turbo.json                       # orquestación de builds del monorepo
│
├── apps/
│   ├── web/                         # ── FRONTEND (Next.js) ──
│   │   ├── next.config.mjs
│   │   ├── tailwind.config.ts
│   │   ├── public/
│   │   │   ├── logo-muelitas.svg
│   │   │   └── illustrations/       # ilustraciones del login
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/
│   │       │   │   ├── login/               # M1: login interactivo
│   │       │   │   │   └── page.tsx
│   │       │   │   └── recuperar-password/
│   │       │   ├── (dashboard)/             # layout protegido por rol
│   │       │   │   ├── layout.tsx           # sidebar + topbar por rol
│   │       │   │   ├── panel/               # M2: dashboard KPIs
│   │       │   │   ├── pacientes/           # M3
│   │       │   │   │   ├── nuevo/           # alta de paciente
│   │       │   │   │   └── [id]/
│   │       │   │   │       ├── perfil/
│   │       │   │   │       ├── historial/   # historial de atenciones
│   │       │   │   │       └── odontograma/
│   │       │   │   ├── servicios/           # M4: catálogo de servicios
│   │       │   │   ├── atenciones/          # M4: flujo de atención (kanban)
│   │       │   │   ├── citas/               # M5
│   │       │   │   │   ├── agenda/          # calendario por dentista/sillón
│   │       │   │   │   └── recordatorios/   # estado de envíos WhatsApp
│   │       │   │   ├── reportes/            # M6
│   │       │   │   │   ├── ventas/
│   │       │   │   │   └── ingresos/
│   │       │   │   └── configuracion/
│   │       │   │       ├── usuarios-roles/
│   │       │   │       └── clinica/
│   │       │   └── api/                     # route handlers (BFF ligero)
│   │       ├── components/
│   │       │   ├── ui/                      # shadcn/ui base
│   │       │   ├── auth/                    # DocumentTypeSelect, LoginForm
│   │       │   ├── dashboard/               # KpiCard, AppointmentsToday
│   │       │   ├── patients/                # PatientForm, HistoryTimeline
│   │       │   ├── appointments/            # CalendarView, SlotPicker
│   │       │   ├── charts/                  # RevenueChart, ServicesPie
│   │       │   └── shared/                  # DataTable, EmptyState
│   │       ├── hooks/                       # useAuth, useRole, usePatients
│   │       ├── lib/                         # apiClient, formatters, rbac.ts
│   │       ├── stores/                      # Zustand (sesión, filtros)
│   │       └── types/                       # DTOs compartidos
│   │
│   └── api/                         # ── BACKEND (NestJS) ──
│       ├── nest-cli.json
│       ├── prisma/
│       │   ├── schema.prisma        # modelo de datos completo
│       │   ├── migrations/
│       │   └── seed.ts              # roles, tipos de documento, servicios base
│       └── src/
│           ├── main.ts
│           ├── app.module.ts
│           ├── common/
│           │   ├── guards/          # JwtGuard, RolesGuard (RBAC)
│           │   ├── decorators/      # @Roles(), @CurrentUser()
│           │   ├── interceptors/    # audit-log
│           │   └── filters/
│           ├── modules/
│           │   ├── auth/            # M1: login, refresh, recuperación
│           │   ├── users/           # usuarios internos + roles
│           │   ├── patients/        # M3: alta, datos, historial
│           │   ├── clinical-records/# M3/M4: atenciones, odontograma
│           │   ├── services/        # M4: catálogo servicios/consultas
│           │   ├── care-flow/       # M4: estados del flujo de atención
│           │   ├── appointments/    # M5: citas, agenda, disponibilidad
│           │   ├── notifications/   # M5: WhatsApp (plantillas, webhooks)
│           │   ├── billing/         # M6: pagos, comprobantes
│           │   ├── reports/         # M6: agregaciones día/mes/año
│           │   └── dashboard/       # M2: KPIs consolidados
│           └── jobs/                # worker BullMQ
│               ├── reminders.processor.ts   # T-24h / T-2h
│               └── reports-cache.processor.ts
│
├── packages/
│   ├── shared-types/                # DTOs y enums compartidos web/api
│   └── config/                      # eslint, tsconfig base
│
└── docs/
    ├── arquitectura.md
    ├── modelo-datos.md              # ERD
    └── flujos/                      # diagramas de flujo de atención y citas
```

---

## 4. Módulos, entidades principales y relaciones

| Módulo | Entidades principales | Atributos clave | Relaciones |
|--------|----------------------|-----------------|------------|
| **M1 Autenticación** | `User`, `Role`, `Permission`, `DocumentType`, `Session` | tipo_documento, nro_documento (único por tipo), password_hash, estado | `User` N:1 `Role` · `Role` N:M `Permission` · `User` N:1 `DocumentType` · `User` 1:N `Session` |
| **M2 Dashboard** | *(vistas materializadas / agregados)* `DailyKpi` | citas_hoy, ingresos_dia, pacientes_nuevos, tasa_asistencia | Se alimenta de `Appointment`, `Payment`, `Patient` (solo lectura) |
| **M3 Pacientes** | `Patient`, `MedicalHistory`, `Allergy`, `Odontogram` | datos personales, contacto WhatsApp, antecedentes, alergias | `Patient` 1:1 `Odontogram` · `Patient` 1:N `MedicalHistory` · `Patient` 1:N `Encounter` (M4) · `Patient` N:1 `DocumentType` |
| **M4 Servicios y flujo** | `Service`, `ServiceCategory`, `Encounter` (atención), `EncounterStatus`, `TreatmentPlan`, `TreatmentPlanItem` | nombre, duración estimada, precio base; estados: *recepcionado → triaje → en atención → finalizado → facturado* | `Service` N:1 `ServiceCategory` · `Encounter` N:1 `Patient`, N:1 `User`(dentista), N:M `Service` (detalle) · `TreatmentPlan` 1:N `TreatmentPlanItem` N:1 `Service` |
| **M5 Citas** | `Appointment`, `Schedule` (disponibilidad), `Chair` (sillón/consultorio), `Reminder`, `MessageLog` | fecha/hora, estado (reservada, confirmada, atendida, no_show, cancelada), canal de recordatorio | `Appointment` N:1 `Patient`, N:1 `User`(dentista), N:1 `Chair`, N:1 `Service` · `Appointment` 1:N `Reminder` 1:N `MessageLog` · una `Appointment` atendida genera 1 `Encounter` (M4) |
| **M6 Reportes** | `Invoice` (comprobante), `InvoiceItem`, `Payment`, `PaymentMethod` | monto, fecha, método (efectivo, Yape/Plin, tarjeta), periodo | `Invoice` N:1 `Encounter` · `Invoice` 1:N `InvoiceItem` N:1 `Service` · `Invoice` 1:N `Payment` N:1 `PaymentMethod` · Reportes agregan `Payment` por día/mes/año |

### Roles sugeridos (RBAC)

| Rol | Alcance típico |
|-----|----------------|
| `ADMIN` | Todo: usuarios, configuración, reportes financieros |
| `DENTISTA` | Su agenda, historiales clínicos, odontograma, planes de tratamiento |
| `RECEPCION` | Alta de pacientes, reserva de citas, cobros, confirmaciones WhatsApp |
| `ASISTENTE` | Flujo de atención (triaje, preparación), lectura de agenda |
| `CONTABILIDAD` | Solo módulo de reportes e ingresos |

### Flujo central (cita → atención → cobro)

```
Reserva de cita (M5) → Recordatorio WhatsApp T-24h/T-2h → Check-in en recepción
→ Encounter creado (M4) → Estados del flujo → Atención del dentista (M3 historial)
→ Cierre clínico → Invoice + Payment (M6) → KPIs del dashboard (M2)
```

---

## 5. Decisiones de arquitectura destacadas

1. **Monorepo con tipos compartidos**: los DTOs viven en `packages/shared-types`; un cambio en el modelo de paciente rompe el build del frontend en compilación, no en producción.
2. **Historial clínico inmutable (append-only)**: las atenciones (`Encounter`) nunca se editan destructivamente; correcciones se registran como adendas con auditoría, práctica estándar en sistemas médicos (OpenEMR) y exigible legalmente.
3. **Recordatorios como cola, no como cron directo**: BullMQ programa jobs por cita; si WhatsApp falla, hay reintentos con backoff y registro en `MessageLog` (visible en `/citas/recordatorios`).
4. **Reportes sobre agregados precalculados**: vistas materializadas por día refrescadas por worker, para que el drill-down día/mes/año sea instantáneo sin castigar la BD transaccional.
5. **Catálogos como datos, no como enums**: tipos de documento, métodos de pago y estados de flujo son tablas administrables desde `/configuracion`.
6. **Separación cita vs. atención**: `Appointment` (promesa futura) y `Encounter` (hecho clínico) son entidades distintas — patrón tomado de Open Dental y del estándar HL7 FHIR (`Appointment` / `Encounter`).

---

## 6. Referencias reales en las que se basa la propuesta

| Sistema | Tipo | Qué se tomó como referencia |
|---------|------|-----------------------------|
| **Open Dental** | Open source (dental, C#/MySQL) | Modelo de datos dental: separación paciente/cita/procedimiento, odontograma, planes de tratamiento, agenda por sillón (operatory) |
| **OpenEMR** | Open source (médico, PHP/MySQL-PostgreSQL) | Historial clínico append-only, auditoría, RBAC granular por rol clínico |
| **Dentrix / Eaglesoft** | SaaS/on-premise comercial (dental, EE. UU.) | Estructura del dashboard operativo: agenda del día, producción vs. cobrado, tasa de no-show |
| **Dentalink** | SaaS dental LATAM | UX de reserva de citas y confirmación por WhatsApp orientada a mercado hispanohablante |
| **Cal.com** | Open source (agendamiento) | Motor de disponibilidad: horarios por profesional, buffers entre citas, prevención de solapamientos |
| **Odoo (módulos Appointments/Dental)** | ERP open source | Vínculo servicio → línea de factura → pago → reporte por periodo |
| **HL7 FHIR** | Estándar de interoperabilidad en salud | Nomenclatura de entidades (`Patient`, `Appointment`, `Encounter`, `Practitioner`) para facilitar futuras integraciones |
| **Mitchell1 / ALLDATA** *(mencionados en el requerimiento)* | SaaS automotriz | Patrón análogo "orden de trabajo + historial del cliente + facturación", pero **no son sistemas médicos**; se citan solo como analogía de flujo |

---

## 7. Próximos pasos sugeridos

1. Validar el modelo de datos (ERD detallado en `docs/modelo-datos.md`).
2. Definir las plantillas HSM de WhatsApp y solicitar su aprobación en Meta (toma días).
3. Prototipar el login y el dashboard en Figma antes de codificar.
4. Definir el alcance de facturación electrónica (SUNAT) si se emitirán boletas/facturas — impacta M6.
