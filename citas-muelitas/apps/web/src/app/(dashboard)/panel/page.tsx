import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  Circle,
  Receipt,
  Stethoscope,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type {
  AppointmentStatus,
  AppointmentSummaryDto,
  DashboardKpisDto,
  EncounterSummaryDto,
  InvoiceSummaryDto,
  MeResponse,
} from "@muelitas/shared-types";
import { APPOINTMENT_STATUS_LABELS } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Money, TimeStamp } from "@/components/ui/numeric";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function greeting(now: Date, firstName: string): string {
  const h = now.getHours();
  if (h < 6) return `Buenas noches, ${firstName}`;
  if (h < 13) return `Buenos días, ${firstName}`;
  if (h < 19) return `Buenas tardes, ${firstName}`;
  return `Buenas noches, ${firstName}`;
}

async function safeFetch<T>(path: string, fallback: T): Promise<T> {
  try {
    return await apiWithSession<T>(path);
  } catch {
    return fallback;
  }
}

async function fetchData() {
  const date = todayIso();
  const [me, kpis, appointments, encountersPending, invoicesToday] = await Promise.all([
    apiWithSession<MeResponse>("/auth/me"),
    apiWithSession<DashboardKpisDto>("/dashboard/kpis"),
    safeFetch<AppointmentSummaryDto[]>(`/appointments?date=${date}`, []),
    safeFetch<EncounterSummaryDto[]>(
      `/encounters?date=${date}&status=FINALIZADO&hasInvoice=false`,
      []
    ),
    safeFetch<InvoiceSummaryDto[]>(`/invoices?date=${date}`, []),
  ]);
  return { me, kpis, appointments, encountersPending, invoicesToday };
}

export default async function PanelPage() {
  const { me, kpis, appointments, encountersPending, invoicesToday } = await fetchData();
  const now = new Date();

  const nextAppointment = appointments.find((a) => {
    if (!(a.status === "SCHEDULED" || a.status === "CONFIRMED")) return false;
    return new Date(a.startsAt).getTime() >= now.getTime() - 5 * 60 * 1000;
  });

  const attended = appointments.filter(
    (a) => a.status === "COMPLETED" || a.status === "IN_PROGRESS"
  ).length;
  const scheduled = appointments.filter(
    (a) => a.status === "SCHEDULED" || a.status === "CONFIRMED"
  ).length;

  const cajaHoy = invoicesToday
    .filter((i) => i.status === "EMITIDA")
    .reduce((acc, i) => acc + Number(i.paidAmount), 0);
  const saldoHoy = invoicesToday
    .filter((i) => i.status === "EMITIDA")
    .reduce((acc, i) => acc + Number(i.balance), 0);
  const pendientesFacturar = encountersPending.length;
  const totalPendienteFacturar = encountersPending.reduce(
    (acc, e) => acc + Number(e.totalAmount),
    0
  );

  const comprobantesConSaldo = invoicesToday.filter(
    (i) => i.status === "EMITIDA" && Number(i.balance) > 0
  ).length;

  const isAdmin = me.role.code === "ADMIN";
  const isReception = me.role.code === "RECEPCION";

  return (
    <div className="space-y-8">
      {/* Saludo */}
      <div>
        <p className="text-sm text-muted-foreground">
          {greeting(now, me.firstName)}.
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Aquí está tu día
        </h1>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={CalendarClock}
          tone="primary"
          label="Citas hoy"
          value={String(appointments.length)}
          hint={`${attended} atendidas · ${scheduled} pendientes`}
          href="/citas"
        />
        <KpiCard
          icon={Wallet}
          tone="success"
          label="Caja del día"
          money={cajaHoy}
          hint={`${invoicesToday.filter((i) => i.status === "EMITIDA").length} comprobante(s) hoy`}
          href={isAdmin || isReception ? "/comprobantes" : undefined}
        />
        <KpiCard
          icon={Receipt}
          tone="warning"
          label="Por cobrar"
          money={saldoHoy}
          hint={`${comprobantesConSaldo} con saldo pendiente`}
          href={isAdmin || isReception ? "/comprobantes" : undefined}
        />
        <KpiCard
          icon={Stethoscope}
          tone="brand"
          label="Sin facturar"
          money={totalPendienteFacturar}
          hint={`${pendientesFacturar} atención(es) finalizadas`}
          href={
            (isAdmin || isReception) && pendientesFacturar > 0
              ? "/atenciones?facturado=pendiente"
              : undefined
          }
        />
      </div>

      {/* Grid principal: hero + lateral */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Próxima cita (hero) */}
        <div className="lg:col-span-2">
          <SectionCard
            title="Próxima cita"
            subtitle={nextAppointment ? "Del día de hoy" : "Sin citas pendientes"}
            action={
              <Link
                href="/citas"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                Ver agenda
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {nextAppointment ? (
              <NextAppointmentBlock appointment={nextAppointment} now={now} />
            ) : (
              <EmptyBlock
                icon={CalendarClock}
                title="No hay más citas hoy"
                text="Cuando llegue la próxima cita aparecerá aquí."
              />
            )}
          </SectionCard>
        </div>

        {/* Requiere tu atención */}
        <div>
          <SectionCard
            title="Requiere tu atención"
            subtitle="Tareas pendientes"
          >
            <ul className="divide-y divide-border/60">
              {pendientesFacturar > 0 && (isAdmin || isReception) && (
                <AttentionRow
                  label={`${pendientesFacturar} atención(es) sin facturar`}
                  detail={
                    <>
                      Total <Money value={totalPendienteFacturar} />
                    </>
                  }
                  href="/atenciones?facturado=pendiente"
                />
              )}
              {comprobantesConSaldo > 0 && (isAdmin || isReception) && (
                <AttentionRow
                  label={`${comprobantesConSaldo} comprobante(s) con saldo`}
                  detail={
                    <>
                      Saldo abierto <Money value={saldoHoy} />
                    </>
                  }
                  href="/comprobantes"
                />
              )}
              {isAdmin && kpis.pending.usersWithPasswordChangeDue > 0 && (
                <AttentionRow
                  label={`${kpis.pending.usersWithPasswordChangeDue} usuario(s) sin cambiar clave`}
                  detail="Requieren atención."
                  href="/configuracion/usuarios?active=true"
                />
              )}
              {pendientesFacturar === 0 &&
                comprobantesConSaldo === 0 &&
                (!isAdmin || kpis.pending.usersWithPasswordChangeDue === 0) && (
                  <li className="px-1 py-8 text-center text-sm text-muted-foreground">
                    Todo al día. Buen trabajo.
                  </li>
                )}
            </ul>
          </SectionCard>
        </div>
      </div>

      {/* Agenda del día + Sesión */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard
            title="Agenda del día"
            subtitle={`${appointments.length} cita(s)`}
            action={
              appointments.length > 6 && (
                <Link
                  href="/citas"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
                >
                  Ver todas
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )
            }
          >
            {appointments.length === 0 ? (
              <EmptyBlock
                icon={CalendarClock}
                title="Sin citas para hoy"
                text="Crea una cita desde Agenda."
              />
            ) : (
              <ul className="divide-y divide-border/60">
                {appointments.slice(0, 6).map((a) => (
                  <AgendaRow key={a.id} appointment={a} now={now} />
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="space-y-6">
          {kpis.patients.birthdaysTodayCount > 0 && (
            <SectionCard
              title="Cumpleaños hoy"
              subtitle={`${kpis.patients.birthdaysTodayCount} paciente(s)`}
            >
              <ul className="divide-y divide-border/60">
                {kpis.patients.birthdaysToday.slice(0, 5).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span className="truncate">
                      {p.firstName} {p.lastNamePaternal}
                    </span>
                    <span className="num text-xs text-muted-foreground">
                      {p.age !== null ? `${p.age} años` : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard title="Actividad" subtitle="Referencias generales">
            <div className="space-y-3 text-sm">
              <StatRow
                icon={Users}
                label="Pacientes activos"
                value={String(kpis.patients.active)}
                sub={`${kpis.patients.newThisMonth} nuevos este mes`}
              />
              <StatRow
                icon={TrendingUp}
                label="Próximos 7 días"
                value={String(kpis.appointments.upcomingIn7Days)}
                sub="citas programadas"
              />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <header className="flex items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

const KPI_TONES = {
  primary: {
    ring: "bg-primary/10 text-primary",
    accent: "text-primary",
  },
  success: {
    ring: "bg-success/10 text-success",
    accent: "text-success",
  },
  warning: {
    ring: "bg-warning/10 text-warning",
    accent: "text-warning",
  },
  brand: {
    ring: "bg-brand/10 text-brand",
    accent: "text-brand",
  },
} as const;

function KpiCard({
  icon: Icon,
  tone,
  label,
  value,
  money,
  hint,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: keyof typeof KPI_TONES;
  label: string;
  value?: string;
  money?: number;
  hint: string;
  href?: string;
}) {
  const t = KPI_TONES[tone];
  const body = (
    <>
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "grid h-10 w-10 place-items-center rounded-lg",
            t.ring
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
        {href && (
          <ArrowUpRight className="h-4 w-4 text-muted-foreground/50 transition-colors group-hover:text-foreground" />
        )}
      </div>
      <p className="mt-6 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <div className="mt-2">
        {money !== undefined ? (
          <span className="num text-2xl font-semibold tracking-tight text-foreground">
            <Money value={money} strong />
          </span>
        ) : (
          <span className="num text-2xl font-semibold tracking-tight text-foreground">
            {value}
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </>
  );
  const base =
    "rounded-xl border border-border bg-card p-5 shadow-sm transition-all";
  if (href) {
    return (
      <Link href={href} className={cn("group block", base, "hover:shadow-md hover:border-primary/40")}>
        {body}
      </Link>
    );
  }
  return <div className={base}>{body}</div>;
}

function NextAppointmentBlock({
  appointment,
  now,
}: {
  appointment: AppointmentSummaryDto;
  now: Date;
}) {
  const start = new Date(appointment.startsAt);
  const diffMin = Math.round((start.getTime() - now.getTime()) / 60_000);
  const relative =
    diffMin <= 0
      ? "En curso"
      : diffMin < 60
        ? `En ${diffMin} min`
        : `En ${Math.round(diffMin / 60)} h`;

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="shrink-0 rounded-lg bg-primary/10 px-5 py-4 text-center">
        <TimeStamp value={start} className="block text-3xl font-semibold text-primary" />
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary/80">
          {relative}
        </p>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-lg font-medium tracking-tight">
          {appointment.patient.firstName} {appointment.patient.lastNamePaternal}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {appointment.service?.name ?? "Sin servicio asignado"} ·{" "}
          {appointment.durationMinutes} min
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Dr(a). {appointment.dentist.firstName}{" "}
          {appointment.dentist.lastNamePaternal} · {appointment.branch.name}
        </p>
      </div>
    </div>
  );
}

function EmptyBlock({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

function AttentionRow({
  label,
  detail,
  href,
}: {
  label: string;
  detail: React.ReactNode;
  href: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 py-3 text-sm transition-colors hover:text-primary"
      >
        <Circle className="h-2 w-2 shrink-0 fill-brand text-brand" />
        <div className="flex-1 min-w-0">
          <p className="text-foreground group-hover:text-primary">{label}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground/50 transition-colors group-hover:text-primary" />
      </Link>
    </li>
  );
}

const APPT_TONE: Record<AppointmentStatus, string> = {
  SCHEDULED: "text-foreground",
  CONFIRMED: "text-foreground",
  IN_PROGRESS: "text-warning",
  COMPLETED: "text-muted-foreground",
  CANCELLED: "text-muted-foreground line-through",
  NO_SHOW: "text-destructive",
};

function AgendaRow({
  appointment,
  now,
}: {
  appointment: AppointmentSummaryDto;
  now: Date;
}) {
  const start = new Date(appointment.startsAt);
  const isPast = start.getTime() < now.getTime();
  const isDone = appointment.status === "COMPLETED";
  return (
    <li className="grid grid-cols-[64px_1fr_auto] items-center gap-4 py-3 text-sm">
      <TimeStamp
        value={start}
        className={cn(
          "text-[15px] font-medium",
          APPT_TONE[appointment.status],
          isPast && !isDone && "opacity-60"
        )}
      />
      <div className="min-w-0">
        <p className={cn("truncate", APPT_TONE[appointment.status])}>
          {appointment.patient.firstName} {appointment.patient.lastNamePaternal}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {appointment.service?.name ?? "—"} · Dr(a).{" "}
          {appointment.dentist.firstName} {appointment.dentist.lastNamePaternal}
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]",
          appointment.status === "COMPLETED" && "bg-success/10 text-success",
          appointment.status === "IN_PROGRESS" && "bg-warning/10 text-warning",
          (appointment.status === "SCHEDULED" || appointment.status === "CONFIRMED") &&
            "bg-primary/10 text-primary",
          (appointment.status === "CANCELLED" || appointment.status === "NO_SHOW") &&
            "bg-destructive/10 text-destructive"
        )}
      >
        {APPOINTMENT_STATUS_LABELS[appointment.status]}
      </span>
    </li>
  );
}

function StatRow({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border/60 bg-background/50 p-3">
      <span className="grid h-9 w-9 place-items-center rounded-md bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="num text-lg font-semibold leading-tight">{value}</p>
      </div>
      <span className="text-[11px] text-muted-foreground">{sub}</span>
    </div>
  );
}
