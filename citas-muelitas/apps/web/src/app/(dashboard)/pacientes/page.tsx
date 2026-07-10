import Link from "next/link";
import type {
  BranchDto,
  DocumentTypeDto,
  MeResponse,
  PatientSummaryDto,
} from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { EditPatientButton, NewPatientButton } from "./patient-dialogs";

export const dynamic = "force-dynamic";

interface SearchParams {
  active?: string;
  search?: string;
  branchId?: string;
}

async function fetchData(params: SearchParams) {
  const qs = new URLSearchParams();
  if (params.active) qs.set("active", params.active);
  if (params.search) qs.set("search", params.search);
  if (params.branchId) qs.set("branchId", params.branchId);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const [patients, documentTypes, branches, me] = await Promise.all([
    apiWithSession<PatientSummaryDto[]>(`/patients${suffix}`),
    api<DocumentTypeDto[]>("/catalogs/document-types"),
    apiWithSession<BranchDto[]>("/catalogs/branches"),
    apiWithSession<MeResponse>("/auth/me"),
  ]);
  return { patients, documentTypes, branches, me };
}

export default async function PatientsListPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { patients, documentTypes, branches, me } = await fetchData(searchParams);
  const activeFilter = searchParams.active ?? "";
  const searchFilter = searchParams.search ?? "";
  const branchFilter = searchParams.branchId ?? "";
  const canWrite = me.role.code === "ADMIN";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pacientes</h1>
          <p className="text-sm text-muted-foreground">
            Registro de pacientes de la clínica.
          </p>
        </div>
        {canWrite && (
          <NewPatientButton
            documentTypes={documentTypes}
            branches={branches}
            defaultBranchId={me.branch?.id ?? null}
          />
        )}
      </div>

      <form className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="text-xs text-muted-foreground">
            Buscar
          </label>
          <input
            id="search"
            name="search"
            defaultValue={searchFilter}
            placeholder="Nombre, apellido, documento, teléfono"
            className="h-10 w-72 rounded-md border border-input bg-background/60 px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="branchId" className="text-xs text-muted-foreground">
            Sede
          </label>
          <select
            id="branchId"
            name="branchId"
            defaultValue={branchFilter}
            className="h-10 w-44 appearance-none rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todas</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
                {!b.active ? " (inactiva)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="active" className="text-xs text-muted-foreground">
            Estado
          </label>
          <select
            id="active"
            name="active"
            defaultValue={activeFilter}
            className="h-10 w-32 appearance-none rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </div>
        <button
          type="submit"
          className="h-10 rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80"
        >
          Filtrar
        </button>
        {(activeFilter || searchFilter || branchFilter) && (
          <Link href="/pacientes" className="text-sm text-muted-foreground hover:text-foreground">
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium text-right w-12">#</th>
                <th className="px-4 py-3 font-medium">Paciente</th>
                <th className="px-4 py-3 font-medium">Documento</th>
                <th className="px-4 py-3 font-medium">Género</th>
                <th className="px-4 py-3 font-medium">Nacimiento</th>
                <th className="px-4 py-3 font-medium">Celular</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                {canWrite && (
                  <th className="px-4 py-3 font-medium text-right">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 && (
                <tr>
                  <td
                    colSpan={canWrite ? 9 : 8}
                    className="px-4 py-10 text-center text-muted-foreground"
                  >
                    No hay pacientes que coincidan con el filtro.
                  </td>
                </tr>
              )}
              {patients.map((p, idx) => (
                <tr
                  key={p.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/pacientes/${p.id}`}
                      className="font-medium text-foreground hover:text-primary transition-colors"
                    >
                      {p.firstName} {p.lastNamePaternal}
                      {p.lastNameMaternal ? ` ${p.lastNameMaternal}` : ""}
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {p.documentType.code} · {p.documentNumber}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {p.gender === "F" ? "F" : p.gender === "M" ? "M" : p.gender === "O" ? "O" : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {p.birthDate ? p.birthDate.slice(0, 10) : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {p.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {p.branch?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {p.active ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        Activo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        Inactivo
                      </span>
                    )}
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right">
                      <EditPatientButton patient={p} branches={branches} />
                    </td>
                  )}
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
