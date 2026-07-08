# Fases de desarrollo — citas-muelitas

> **Spec de diseño** · Plan por fases para llegar de forma sólida a la reserva conversacional de citas por WhatsApp
> Fecha: 2026-07-08 · Base: `arquitectura-citas-muelitas.md`

---

## 1. Contexto y decisiones aprobadas

Sistema de gestión para clínica dental multi-sede, cuyo objetivo final es permitir a los pacientes reservar citas por WhatsApp mediante una conversación con un bot. El desarrollo avanza por **fases end-to-end incrementales** (Enfoque C): cada fase deja el sistema usable en el navegador por un rol real, con criterios de listo verificables.

Decisiones tomadas durante el brainstorming:

- **Objetivo final:** reserva conversacional completa por WhatsApp (paciente agenda desde cero por chat, sin intervención humana).
- **Escala:** multi-sede desde el día 1. `clinic_id` y `branch_id` presentes en todas las tablas de dominio desde la Fase 0.
- **Base previa a WhatsApp:** base clínica operativa — auth, pacientes, servicios, agenda, atenciones y pagos simples. Odontograma temporal, reportes con drill-down y dashboard de KPIs quedan post-WhatsApp.
- **Integración SUNAT:** fuera de alcance de este spec.
- **Estrategia por fase:** vertical end-to-end (BD → API → UI). Cada fase se demuestra en navegador antes de pasar a la siguiente.

---

## 2. Reglas transversales (aplican desde F0, no se negocian después)

1. **Multi-tenant desde el arranque.** Toda tabla que pertenezca a una sede lleva `clinic_id` y (donde aplique) `branch_id`. Middleware de Prisma inyecta el filtro automáticamente según la sesión.
2. **Historial clínico append-only.** Las atenciones (`Encounter`) nunca se editan destructivamente; correcciones se registran como adendas con `parent_id` y auditoría.
3. **Catálogos como tablas.** Tipos de documento, métodos de pago, estados del flujo, categorías de servicio, plantillas WhatsApp — todos son tablas administrables, no enums rígidos.
4. **Auditoría de acceso a historia clínica.** Log de quién vio qué paciente y cuándo. Interceptor a nivel de API.
5. **Prevención de doble-booking a nivel BD.** Exclusion constraint de PostgreSQL sobre `tstzrange` por `chair_id`, no solo validación de aplicación.
6. **Tipos compartidos.** DTOs viven en `packages/shared-types`; Zod (frontend) y class-validator (backend) se generan de un solo esquema para no duplicar reglas.
7. **Idempotencia de jobs.** Cualquier worker (recordatorios, cache) debe ser idempotente; reinicios del proceso no producen efectos duplicados.

---

## 3. Mapa panorámico de fases

| Fase | Nombre | Rol que la valida | Entregable verificable |
|------|--------|-------------------|------------------------|
| F0 | Bootstrap + walking skeleton | Dev | Login con documento entra a un dashboard vacío. Multi-tenant cableado. |
| F1 | Sedes, usuarios y roles | ADMIN | ADMIN crea sede, crea usuarios con roles, recepcionista entra y ve solo su sede. |
| F2 | Pacientes | RECEPCIÓN | Recepción registra pacientes (incluye menores con apoderado). Dentista los consulta. |
| F3 | Servicios + agenda manual | RECEPCIÓN + DENTISTA | Recepción agenda cita para un servicio, con dentista, en un sillón, sin solapamientos. |
| F4 | Atención + cierre con pago | DENTISTA + RECEPCIÓN | Check-in → atención → cobro. Ciclo cita→atención→cobro cerrado. |
| F5 | Recordatorios WhatsApp (saliente) | PACIENTE | Paciente recibe recordatorio T-24h y T-2h por WhatsApp, con reintentos y log. |
| F6 | Confirmación bidireccional WhatsApp | PACIENTE | Paciente responde SÍ/NO por WhatsApp y la cita se marca confirmada/cancelada sola. |
| F7 | Bot conversacional de reserva | PACIENTE nuevo | Paciente escribe al WhatsApp y agenda cita completa (servicio + horario) sin humano. |

**Fuera de alcance de este spec (post-WhatsApp):** odontograma temporal con snapshots, reportes con drill-down y vistas materializadas, dashboard de KPIs (M2), consentimientos informados, portal del paciente, rol CONTABILIDAD.

---

## 4. Detalle por fase

### F0 — Bootstrap + walking skeleton

**Qué se construye.** Monorepo con Next.js + NestJS + Prisma + Postgres + Redis en `docker-compose`. Auth mínima con JWT (access + refresh) y login por tipo/nro de documento + contraseña (Argon2). Dashboard protegido que solo saluda al usuario logueado. Seed inicial con una clínica de prueba, una sede y un usuario ADMIN.

**Entidades nuevas.** `Clinic`, `Branch`, `DocumentType`, `User`, `Role`, `Session`. `clinic_id` y `branch_id` ya presentes en `User` desde este momento.

**Criterio de listo.**
- `docker-compose up` levanta todo en un comando.
- ADMIN se loguea desde el navegador y ve una pantalla con su nombre y sede activa.
- Prisma migra limpio y el seed carga la clínica + ADMIN de prueba.
- Endpoint `/health` responde OK.

---

### F1 — Sedes, usuarios y roles

**Qué se construye.** CRUD de sedes (`Branch`), CRUD de usuarios internos, asignación de rol y sede(s) por usuario. Guards de RBAC (`JwtGuard`, `RolesGuard`). Selector de sede activa en la topbar cuando el user pertenece a más de una. Auditoría básica: log de logins y cambios de rol.

Al crear cualquier usuario interno, el formulario captura **datos personales comunes** en `StaffProfile` (nombres, apellidos, teléfono, correo). Si el rol elegido es DENTISTA, el formulario amplía con **datos profesionales** en `DentistProfile`: colegiatura (COP, opcional con formato peruano de 5 dígitos), especialidad principal (obligatoria) y especialidades adicionales (opcional, N:M). Las especialidades del dentista son únicas para toda la clínica, no varían por sede.

CRUD de especialidades desde configuración: ADMIN agrega/desactiva especialidades (cada una con nombre y código corto tipo `ORTO`, `ENDO`, `PERIO` para reportes futuros). No se borran si están en uso; solo se desactivan.

**Entidades nuevas.** `Permission`, `UserBranch` (N:M user↔branch), `AuditLog`, `StaffProfile` (1:1 con `User`), `DentistProfile` (1:1 con `User`, solo cuando `role=DENTISTA`), `Specialty` (catálogo con seed inicial: Odontología General, Ortodoncia, Endodoncia, Periodoncia, Odontopediatría, Cirugía Bucomaxilofacial, Prostodoncia/Rehabilitación Oral, Restauradora/Estética, Implantología), `DentistSpecialty` (N:M con flag `is_primary`).

**Roles definidos.** ADMIN, DENTISTA, RECEPCION, ASISTENTE. CONTABILIDAD queda para post-WhatsApp.

**Validaciones específicas.**
- COP único por clínica cuando está presente (dos dentistas no pueden compartir COP en la misma clínica).
- Formato de COP validado (5 dígitos numéricos) cuando se ingresa.
- Solo un `is_primary=true` por dentista (unique constraint parcial).
- No se puede desactivar una especialidad marcada como principal de algún dentista activo.
- La firma/sello digital para historias clínicas no se captura aún — se agrega en F4 cuando llegue el `Encounter`.

**Criterio de listo.**
- ADMIN crea una segunda sede y una recepcionista asignada solo a esa sede.
- La recepcionista entra y en su topbar solo ve su sede.
- Un DENTISTA sin sede activa no puede acceder a datos.
- Cualquier endpoint sin `@Roles()` correcto devuelve 403.
- ADMIN crea un dentista con COP "12345", especialidad principal Ortodoncia + adicional Odontopediatría, y aparece en el listado con ambas etiquetas (principal marcada).
- Intentar crear otro dentista con el mismo COP en la misma clínica → error claro.
- ADMIN intenta desactivar la especialidad Ortodoncia mientras hay dentistas con ella como principal → bloqueado con mensaje.
- El formulario de creación de RECEPCION no muestra los campos de COP ni especialidad.

---

### F2 — Pacientes

**Qué se construye.** CRUD de pacientes por sede. Datos personales, contactos (WhatsApp obligatorio), apoderado opcional para menores. Búsqueda por documento y por nombre. Alergias y antecedentes en texto libre (todavía no odontograma). Ficha del paciente con pestañas placeholder para *Historial* y *Citas* (se llenan en fases siguientes).

**Entidades nuevas.** `Patient`, `Guardian`, `Allergy`, `MedicalHistoryNote` (texto libre por ahora).

**Criterio de listo.**
- RECEPCION registra un paciente adulto y un menor con apoderado.
- DENTISTA busca al paciente por DNI y abre su ficha.
- Un paciente creado en la sede A no aparece en búsquedas de la sede B (a menos que ADMIN habilite "vista global").
- No se permite crear dos pacientes con el mismo (tipo+nro documento) en la misma clínica.

---

### F3 — Servicios + agenda manual

**Qué se construye.** CRUD de servicios (nombre, duración estimada, precio base), categorías de servicio, sillones (`Chair`) por sede, horarios de trabajo por dentista (`Schedule`) con soporte para excepciones (feriados, días especiales). Motor de disponibilidad. Reserva manual de cita desde recepción: elige paciente, dentista, sillón, servicio, horario. Vista de calendario (día/semana) por dentista y por sillón. Estados: `reservada`, `confirmada`, `cancelada`, `no_show`, `atendida` (esta última se activa en F4).

Al configurar un `Service`, el ADMIN marca qué especialidades pueden ejecutarlo (mínimo una). El motor de disponibilidad **filtra dentistas por especialidad**: solo aparecen los dentistas de la sede activa cuya intersección entre sus especialidades (principal + adicionales) y las del servicio elegido no sea vacía. Si un servicio no tiene ningún dentista disponible en una sede, el sistema lo marca visualmente en la agenda para que ADMIN complete la configuración.

**Entidades nuevas.** `Service`, `ServiceCategory`, `Chair`, `Schedule`, `ScheduleException`, `Holiday`, `Appointment`, `ServiceSpecialty` (N:M service↔specialty).

**Validaciones específicas.**
- Un servicio no puede crearse sin al menos una especialidad asignada.
- Un servicio no puede quedar sin especialidades (edición): se debe mantener al menos una.

**Criterio de listo.**
- Intentar reservar dos citas en el mismo sillón a la misma hora → la BD lo rechaza (exclusion constraint sobre `tstzrange`).
- Intentar reservar con un dentista fuera de su horario → el sistema lo bloquea con mensaje claro.
- Un feriado bloquea todos los slots del día.
- Se puede reprogramar y cancelar una cita, con motivo registrado.
- Al agendar "Colocación de brackets" (marcado solo para Ortodoncia), la lista de dentistas solo muestra ortodoncistas de esa sede.
- Un dentista con Ortodoncia (principal) + Odontopediatría (adicional) aparece disponible tanto para servicios de ortodoncia como de odontopediatría.
- Intentar crear un servicio sin ninguna especialidad asignada → error claro.

---

### F4 — Atención + cierre con pago

**Qué se construye.** Check-in en recepción convierte la cita en `Encounter`. Máquina de estados del flujo: `recepcionado → triaje → en_atencion → finalizado → cobrado`. Dentista registra qué servicios ejecutó realmente (pueden diferir del servicio agendado — se agregan o quitan). Cierre clínico dispara la generación de `Invoice` interno (no fiscal) y `Payment` con métodos configurables (efectivo, Yape/Plin, tarjeta, transferencia). Historial cronológico del paciente empieza a llenarse con las atenciones (append-only: correcciones = adenda con `parent_id`).

**Entidades nuevas.** `Encounter`, `EncounterStatus`, `EncounterService` (N:M encounter↔service con precio congelado al momento), `Invoice`, `InvoiceItem`, `Payment`, `PaymentMethod`.

**Criterio de listo.**
- Paciente con cita confirmada llega, recepción hace check-in y la atención aparece en el kanban del dentista.
- Dentista mueve la atención por los estados y añade un servicio extra no agendado.
- Al finalizar, recepción cobra en efectivo + Yape (pago mixto) y cierra.
- Al abrir la ficha del paciente, la atención aparece en su historial con fecha, dentista y servicios.
- Intentar editar un `Encounter` finalizado falla; solo se puede crear una adenda que referencia al original.

---

### F5 — Recordatorios WhatsApp (unidireccional)

**Qué se construye.** Provider abstraído (`WhatsAppProvider`) con dos implementaciones intercambiables: **Meta WhatsApp Cloud API** (default) y **Twilio WhatsApp** (fallback). Plantillas HSM aprobadas para mensajes salientes: recordatorio T-24h, T-2h, y confirmación de reserva. Al crear/confirmar una `Appointment`, un worker BullMQ programa los jobs correspondientes con delay preciso. Cada intento de envío queda en `MessageLog` con estado (`queued`, `sent`, `delivered`, `read`, `failed`) y `error_code` si aplica. Reintentos con backoff exponencial en fallos temporales; a los definitivos se marca `failed` y se notifica a recepción. Vista `/citas/recordatorios` muestra los envíos filtrables por fecha/sede/estado.

**Entidades nuevas.** `Reminder`, `MessageLog`, `WhatsAppTemplate` (catálogo de plantillas aprobadas con sus placeholders).

**Dependencias externas.** Número de WhatsApp Business verificado en Meta + plantillas HSM aprobadas. El trámite puede tomar 1-3 días y debe iniciarse en paralelo con F0-F1 para no bloquear F5.

**Criterio de listo.**
- Al confirmar una cita en la agenda, aparecen 2 jobs programados en `MessageLog` (T-24h y T-2h).
- El paciente recibe el mensaje en su WhatsApp con nombre, fecha, hora, dentista y sede.
- Si se cancela la cita antes del envío, los jobs pendientes se cancelan.
- Si Meta responde con error de plantilla no aprobada → falla inmediata, marcada `failed_permanent`, sin reintento.
- Si el envío falla por red, hay 3 reintentos con backoff (5min, 30min, 2h) antes de marcarse `failed`.
- Ninguna cita crea recordatorios duplicados aunque el worker se reinicie a mitad del proceso (idempotencia por `appointment_id + reminder_type`).

---

### F6 — Confirmación bidireccional WhatsApp

**Qué se construye.** Webhook público `/webhooks/whatsapp` que recibe mensajes entrantes. Parser de respuestas simples (SÍ / NO / palabras equivalentes: "confirmo", "no puedo", "cancelar"). Ligación del mensaje entrante a la última cita pendiente de confirmación del paciente por su número de WhatsApp. Actualización automática de `Appointment.estado` a `confirmada` o `cancelada`. Notificación en tiempo real a recepción cuando un paciente pide reprogramar (aún resuelto manualmente por humano — el bot vendrá en F7). Los mensajes entrantes también se guardan en `MessageLog` con `direction=inbound`.

**Entidades nuevas.** `IncomingMessage` (append-only, auditoría de todo lo recibido), `ConversationHint` (marca cuando un mensaje entrante no pudo ser interpretado y quedó pendiente de atención humana).

**Consideraciones de seguridad.**
- Validación de firma HMAC del webhook antes de procesar.
- Ventana de 24h de WhatsApp: si el paciente escribe fuera de ventana, la respuesta usa plantilla o queda como conversación pendiente para recepción.
- Rate limiting en el webhook para prevenir abuso.
- Ligación por número de WhatsApp puede ser ambigua si dos pacientes comparten teléfono (familia); se elige la cita más próxima y se registra el caso ambiguo para revisión.

**Criterio de listo.**
- Paciente responde "sí" al recordatorio → cita pasa a `confirmada` en menos de 5 segundos.
- Paciente responde "no puedo" → cita pasa a `cancelada` y aparece notificación en el dashboard de recepción de esa sede.
- Paciente responde "quiero cambiar la hora" → aparece aviso en recepción con el número y último contexto, pero la cita no cambia sola.
- Un webhook con firma inválida devuelve 401 y no altera nada.
- Si dos pacientes comparten el mismo número, se procesa la cita más próxima y el caso queda registrado en `ConversationHint`.

---

### F7 — Bot conversacional de reserva

**Qué se construye.** Motor de conversación basado en **máquina de estados finita** (evita depender de LLM para el flujo estructurado; el LLM solo se usa opcionalmente para interpretar el intent inicial). Estados: `saludo → identificar_paciente → elegir_servicio → mostrar_horarios → confirmar_reserva → cerrada`, con transiciones a `escalar_a_humano` en cualquier punto. Reuso completo del motor de disponibilidad de F3 — el bot no tiene su propia agenda. Pacientes nuevos: recopila datos mínimos por chat y crea el `Patient` como `no_verificado` (recepción valida al llegar). Comando `agente` o cualquier frase no interpretable → escalamiento inmediato. Contexto de la conversación se guarda en Redis con TTL de 24h; si el paciente abandona y vuelve horas después, retoma donde estaba dentro del TTL.

**Entidades nuevas.** `Conversation`, `ConversationState`, `ConversationMessage` (append-only, para auditoría y para reentrenar el bot).

**Estrategia de robustez.**
- El bot **nunca** modifica citas ya confirmadas — solo crea nuevas. Cambios los hace recepción.
- Cada reserva creada por el bot lleva `source=whatsapp_bot` para poder auditar y medir tasa de éxito.
- Feature flag `whatsapp_enabled` por sede: una clínica puede tener el bot activo y otra no.
- Si Redis está caído, el bot degrada a "escalar a humano" en lugar de romperse.
- Toda operación de disponibilidad y creación de cita pasa por los mismos servicios que usa la UI de recepción (no hay lógica clínica duplicada).

**Criterio de listo.**
- Paciente existente escribe al WhatsApp, elige servicio de una lista, elige horario de los disponibles, confirma, y recibe la confirmación con datos de su cita — todo por chat, sin humano.
- Paciente nuevo pasa por el mismo flujo pero se le pide DNI/nombre/edad al inicio; queda registrado como `no_verificado`.
- En cualquier momento el paciente escribe "agente" y la conversación se transfiere a recepción con todo el contexto.
- Si intenta reservar un horario que se acaba de ocupar entre "mostrar horarios" y "confirmar", el bot muestra el error y ofrece los siguientes disponibles (no crashea).
- Métrica visible en dashboard de recepción: cuántas citas del día vinieron por bot vs. por recepción.

---

## 5. Notas de diseño transversales a F5-F7 (integración WhatsApp)

- `WhatsAppProvider` es una interfaz. F5 la implementa para Meta; F7 puede añadir Twilio si Meta falla. Cambiar de provider no debe tocar código de negocio.
- Todos los mensajes salientes e entrantes viven en `MessageLog` con la misma forma (una sola tabla, campo `direction`).
- El bot es un **cliente más** de los servicios de agenda que usa la recepción. Si mañana el bot es reemplazado por un asistente humano remoto, la infraestructura no cambia.
- Toda la funcionalidad de F5-F7 es opcional por sede (feature flag `whatsapp_enabled`), para que una clínica pueda usar el sistema sin WhatsApp si no tiene la cuenta Business.

---

## 6. Fuera de alcance

Los siguientes puntos existen en el documento de arquitectura pero **no** son parte de este plan por fases. Se abordarán en un spec posterior después de F7:

- Odontograma con snapshots temporales por atención.
- Reportes con drill-down día/mes/año y vistas materializadas.
- Dashboard de KPIs consolidados (M2 del documento de arquitectura).
- Consentimientos informados firmados digitalmente.
- Portal del paciente (auto-servicio web).
- Rol CONTABILIDAD y facturación electrónica SUNAT.
- Integraciones HL7 FHIR.

---

## 7. Próximo paso

Al aprobar este spec, se genera un plan de implementación detallado para **F0 (Bootstrap + walking skeleton)** en un archivo separado dentro de `docs/superpowers/plans/`. Cada fase subsiguiente tendrá su propio plan cuando la anterior esté cerrada.
