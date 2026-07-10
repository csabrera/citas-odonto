import Link from "next/link";
import { redirect } from "next/navigation";
import type {
  BranchDto,
  DocumentTypeDto,
  MeResponse,
  SpecialtyDto,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { EditCollaboratorButton } from "./collaborator-dialog";
import { NewCollaboratorButton } from "./new-collaborator-dialog";
import { ScheduleButton } from "./schedules-dialog";

export const dynamic = "force-dynamic";

interface SearchParams {
  specialtyId?: string;
  branchId?: string;
  search?: string;
  active?: string;
}

async function fetchData(params: SearchParams) {
  const me = await apiWithSession<MeResponse>("/auth/me");
  if (me.role.code !== "ADMIN") redirect("/panel");

  const qs = new URLSearchParams({ roleCode: "DENTISTA" });
  if (params.specialtyId) qs.set("specialtyId", params.specialtyId);
  if (params.branchId) qs.set("branchId", params.branchId);
  if (params.search) qs.set("search", params.search);
  if (params.active) qs.set("active", params.active);

  const [collaborators, specialties, branches, documentTypes] = await Promise.all([
    apiWithSession<UserSummaryDto[]>(`/users?${qs.toString()}`),
    apiWithSession<SpecialtyDto[]>("/catalogs/specialties"),
    apiWithSession<BranchDto[]>("/catalogs/branches"),
    api<DocumentTypeDto[]>("/catalogs/document-types"),
  ]);
  return { collaborators, specialties, branches, documentTypes, me };
}

export default async function CollaboratorsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { collaborators, specialties, branches, documentTypes } = await fetchData(
    searchParams
  );
  const specialtyFilter = searchParams.specialtyId ?? "";
  const branchFilter = searchParams.branchId ?? "";
  const searchFilter = searchParams.search ?? "";
  const activeFilter = searchParams.active ?? "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Colaboradores</h1>
          <p className="text-sm text-muted-foreground">
            Dentistas de la clínica y sus especialidades.
          </p>
        </div>
        <NewCollaboratorButton
          documentTypes={documentTypes}
          specialties={specialties}
          branches={branches}
        />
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
            placeholder="Nombre, documento, email"
            className="h-10 w-56 rounded-md border border-input bg-background/60 px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="specialtyId" className="text-xs text-muted-foreground">
            Especialidad
          </label>
          <select
            id="specialtyId"
            name="specialtyId"
            defaultValue={specialtyFilter}
            className="h-10 w-56 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todas</option>
            {specialties.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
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
            defaultValue={branchFilter}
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
          <label htmlFor="active" className="text-xs text-muted-foreground">
            Estado
          </label>
          <select
            id="active"
            name="active"
            defaultValue={activeFilter}
            className="h-10 w-32 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
        {(specialtyFilter || branchFilter || searchFilter || activeFilter) && (
          <Link
            href="/configuracion/colaboradores"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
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
                <th className="px-4 py-3 font-medium">Colaborador</th>
                <th className="px-4 py-3 font-medium">Documento</th>
                <th className="px-4 py-3 font-medium">Especialidades</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {collaborators.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    No hay colaboradores. Ve a Usuarios para dar de alta a un dentista.
                  </td>
                </tr>
              )}
              {collaborators.map((c, idx) => (
                <tr
                  key={c.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {c.firstName} {c.lastNamePaternal}
                      {c.lastNameMaternal ? ` ${c.lastNameMaternal}` : ""}
                    </p>
                    {c.email && (
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {c.documentType.code} · {c.documentNumber}
                  </td>
                  <td className="px-4 py-3">
                    {c.specialties.length === 0 ? (
                      <span className="text-xs italic text-muted-foreground">
                        Sin especialidad
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {c.specialties.map((s) => (
                          <span
                            key={s.id}
                            className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.branch?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {c.active ? (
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
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-3">
                      <ScheduleButton collaborator={c} branches={branches} />
                      <EditCollaboratorButton
                        collaborator={c}
                        specialties={specialties}
                        branches={branches}
                      />
                    </div>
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
