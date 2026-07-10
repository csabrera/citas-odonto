import Link from "next/link";
import { FileText } from "lucide-react";
import type {
  BranchDto,
  EncounterStatus,
  EncounterSummaryDto,
  MeResponse,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { ENCOUNTER_STATUS_LABELS } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { NewEncounterButton } from "./encounter-list-actions";
import { EmitInvoiceButton } from "./[id]/emit-invoice-button";

export const dynamic = "force-dynamic";

interface SearchParams {
  date?: string;
  status?: string;
  dentistId?: string;
  branchId?: string;
  facturado?: string; // "pendiente" | "facturado"
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const statusStyle: Record<EncounterStatus, string> = {
  RECEPCIONADO: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  EN_TRIAJE: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  EN_ATENCION: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  FINALIZADO: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  CANCELADO: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

async function fetchData(params: SearchParams) {
  const dateFilter = params.date ?? todayIso();
  const qs = new URLSearchParams({ date: dateFilter });
  if (params.status) qs.set("status", params.status);
  if (params.dentistId) qs.set("dentistId", params.dentistId);
  if (params.branchId) qs.set("branchId", params.branchId);
  if (params.facturado === "pendiente") {
    qs.set("status", "FINALIZADO");
    qs.set("hasInvoice", "false");
  } else if (params.facturado === "facturado") {
    qs.set("hasInvoice", "true");
  }

  const [encounters, dentists, branches, me] = await Promise.all([
    apiWithSession<EncounterSummaryDto[]>(`/encounters?${qs.toString()}`),
    apiWithSession<UserSummaryDto[]>("/users?roleCode=DENTISTA&active=true"),
    apiWithSession<BranchDto[]>("/catalogs/branches"),
    apiWithSession<MeResponse>("/auth/me"),
  ]);
  return { encounters, dentists, branches, me, dateFilter };
}

export default async function EncountersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { encounters, dentists, branches, me, dateFilter } = await fetchData(searchParams);
  const canCheckIn = ["ADMIN", "RECEPCION", "ASISTENTE"].includes(me.role.code);
  const canEmit = me.role.code === "ADMIN" || me.role.code === "RECEPCION";
  const pendingCount = encounters.filter(
    (e) => e.status === "FINALIZADO" && !e.hasInvoice
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Atenciones</h1>
          <p className="text-sm text-muted-foreground">
            {encounters.length} atención(es) para{" "}
            {new Date(dateFilter + "T00:00:00").toLocaleDateString("es-PE", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        {canCheckIn && (
          <NewEncounterButton dentists={dentists} branches={branches} me={me} />
        )}
      </div>

      {canEmit && pendingCount > 0 && searchParams.facturado !== "pendiente" && (
        <Link
          href={`/atenciones?facturado=pendiente${searchParams.date ? `&date=${searchParams.date}` : ""}`}
          className="flex items-center justify-between rounded-lg border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm shadow-sm transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:hover:bg-amber-500/20"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="font-medium text-amber-900 dark:text-amber-100">
                {pendingCount} atención(es) finalizada(s) sin facturar
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Los pacientes esperan su comprobante para poder cobrar.
              </p>
            </div>
          </div>
          <span className="text-xs text-amber-700 dark:text-amber-300">Ver pendientes →</span>
        </Link>
      )}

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
          <label htmlFor="status" className="text-xs text-muted-foreground">
            Estado
          </label>
          <select
            id="status"
            name="status"
            defaultValue={searchParams.status ?? ""}
            className="h-10 w-44 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            {(Object.keys(ENCOUNTER_STATUS_LABELS) as EncounterStatus[]).map((s) => (
              <option key={s} value={s}>
                {ENCOUNTER_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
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
        {canEmit && (
          <div className="flex flex-col gap-1">
            <label htmlFor="facturado" className="text-xs text-muted-foreground">
              Facturación
            </label>
            <select
              id="facturado"
              name="facturado"
              defaultValue={searchParams.facturado ?? ""}
              className="h-10 w-52 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas</option>
              <option value="pendiente">Pendientes de facturar</option>
              <option value="facturado">Facturadas</option>
            </select>
          </div>
        )}
        <button
          type="submit"
          className="h-10 rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80"
        >
          Filtrar
        </button>
        <Link
          href="/atenciones"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Hoy
        </Link>
      </form>

      <Card>
        <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-12 px-4 py-3 text-right font-medium">#</th>
                <th className="px-4 py-3 font-medium">Check-in</th>
                <th className="px-4 py-3 font-medium">Paciente</th>
                <th className="px-4 py-3 font-medium">Dentista</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Facturación</th>
              </tr>
            </thead>
            <tbody>
              {encounters.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    No hay atenciones para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {encounters.map((e, idx) => (
                <tr
                  key={e.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {new Date(e.checkedInAt).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/atenciones/${e.id}`}
                      className="font-medium hover:text-primary hover:underline"
                    >
                      {e.patient.firstName} {e.patient.lastNamePaternal}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      DNI {e.patient.documentNumber}
                      {e.patient.phone ? ` · ${e.patient.phone}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {e.dentist.firstName} {e.dentist.lastNamePaternal}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{e.branch.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle[e.status]}`}
                    >
                      {ENCOUNTER_STATUS_LABELS[e.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    S/ {e.totalAmount}
                    <p className="text-xs text-muted-foreground">
                      {e.serviceCount} servicio(s)
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {e.hasInvoice && e.invoiceId ? (
                      <Link
                        href={`/comprobantes/${e.invoiceId}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <FileText className="h-3 w-3" />
                        Facturado
                      </Link>
                    ) : e.status === "FINALIZADO" ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                          Pendiente facturar
                        </span>
                        {canEmit && (
                          <EmitInvoiceButton
                            encounterId={e.id}
                            totalGross={e.totalAmount}
                            trigger={
                              <button
                                type="button"
                                className="text-xs font-medium text-primary hover:underline"
                              >
                                Facturar
                              </button>
                            }
                          />
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </CardContent>
      </Card>
    </div>
  );
}
