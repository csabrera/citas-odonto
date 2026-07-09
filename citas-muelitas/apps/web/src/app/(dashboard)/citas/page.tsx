import Link from "next/link";
import type {
  AppointmentStatus,
  AppointmentSummaryDto,
  BranchDto,
  MeResponse,
  ServiceSummaryDto,
  SpecialtyDto,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { APPOINTMENT_STATUS_LABELS } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { EditAppointmentButton, NewAppointmentButton } from "./appointment-dialogs";

export const dynamic = "force-dynamic";

interface SearchParams {
  date?: string;
  dentistId?: string;
  branchId?: string;
  status?: string;
}

function todayIso(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function fetchData(params: SearchParams) {
  const dateFilter = params.date ?? todayIso();
  const qs = new URLSearchParams({ date: dateFilter });
  if (params.dentistId) qs.set("dentistId", params.dentistId);
  if (params.branchId) qs.set("branchId", params.branchId);
  if (params.status) qs.set("status", params.status);

  const [appointments, dentists, branches, services, specialties, me] = await Promise.all([
    apiWithSession<AppointmentSummaryDto[]>(`/appointments?${qs.toString()}`),
    apiWithSession<UserSummaryDto[]>("/users?roleCode=DENTISTA&active=true"),
    apiWithSession<BranchDto[]>("/catalogs/branches"),
    apiWithSession<ServiceSummaryDto[]>("/services?active=true"),
    apiWithSession<SpecialtyDto[]>("/catalogs/specialties"),
    apiWithSession<MeResponse>("/auth/me"),
  ]);
  return { appointments, dentists, branches, services, specialties, me, dateFilter };
}

const statusStyle: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  CONFIRMED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  IN_PROGRESS: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  COMPLETED: "bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300",
  CANCELLED: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  NO_SHOW: "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300",
};

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { appointments, dentists, branches, services, specialties, me, dateFilter } =
    await fetchData(searchParams);
  const canBook = ["ADMIN", "RECEPCION", "ASISTENTE"].includes(me.role.code);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-sm text-muted-foreground">
            {appointments.length} cita(s) para{" "}
            {new Date(dateFilter + "T00:00:00").toLocaleDateString("es-PE", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        {canBook && (
          <NewAppointmentButton
            dentists={dentists}
            branches={branches}
            services={services}
            specialties={specialties}
          />
        )}
      </div>

      <form className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className="text-xs text-muted-foreground">
            Fecha
          </label>
          <input
            id="date"
            name="date"
            type="date"
            defaultValue={dateFilter}
            className="h-10 rounded-md border border-input bg-background/60 px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="dentistId" className="text-xs text-muted-foreground">
            Dentista
          </label>
          <select
            id="dentistId"
            name="dentistId"
            defaultValue={searchParams.dentistId ?? ""}
            className="h-10 w-52 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            {dentists.map((d) => (
              <option key={d.id} value={d.id}>
                {d.firstName} {d.lastNamePaternal}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="branchId" className="text-xs text-muted-foreground">
            Sede
          </label>
          <select
            id="branchId"
            name="branchId"
            defaultValue={searchParams.branchId ?? ""}
            className="h-10 w-44 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todas</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-xs text-muted-foreground">
            Estado
          </label>
          <select
            id="status"
            name="status"
            defaultValue={searchParams.status ?? ""}
            className="h-10 w-40 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            {(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[]).map((s) => (
              <option key={s} value={s}>
                {APPOINTMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="h-10 rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80"
        >
          Filtrar
        </button>
        <Link href="/citas" className="text-sm text-muted-foreground hover:text-foreground">
          Hoy
        </Link>
      </form>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium text-right w-12">#</th>
                <th className="px-4 py-3 font-medium">Hora</th>
                <th className="px-4 py-3 font-medium">Paciente</th>
                <th className="px-4 py-3 font-medium">Dentista</th>
                <th className="px-4 py-3 font-medium">Servicio</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    No hay citas para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {appointments.map((a, idx) => (
                <tr
                  key={a.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium">
                    {new Date(a.startsAt).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    <span className="text-xs text-muted-foreground"> · {a.durationMinutes}m</span>
                  </td>
                  <td className="px-4 py-3">
                    {a.patient.firstName} {a.patient.lastNamePaternal}
                    {a.patient.phone && (
                      <p className="text-xs text-muted-foreground">{a.patient.phone}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.dentist.firstName} {a.dentist.lastNamePaternal}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.service?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{a.branch.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle[a.status]}`}
                    >
                      {APPOINTMENT_STATUS_LABELS[a.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <EditAppointmentButton
                      appointment={a}
                      dentists={dentists}
                      branches={branches}
                      services={services}
                      currentUserId={me.id}
                      currentRoleCode={me.role.code}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
