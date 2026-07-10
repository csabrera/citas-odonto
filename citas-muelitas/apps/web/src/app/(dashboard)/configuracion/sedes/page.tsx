import Link from "next/link";
import { redirect } from "next/navigation";
import type { BranchSummaryDto, MeResponse } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { EditBranchButton, NewBranchButton } from "./branch-dialogs";

export const dynamic = "force-dynamic";

interface SearchParams {
  active?: string;
  search?: string;
}

async function fetchData(params: SearchParams) {
  const me = await apiWithSession<MeResponse>("/auth/me");
  if (me.role.code !== "ADMIN") redirect("/panel");

  const qs = new URLSearchParams();
  if (params.active) qs.set("active", params.active);
  if (params.search) qs.set("search", params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const branches = await apiWithSession<BranchSummaryDto[]>(`/branches${suffix}`);
  return { branches, me };
}

export default async function BranchesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { branches } = await fetchData(searchParams);
  const activeFilter = searchParams.active ?? "";
  const searchFilter = searchParams.search ?? "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sedes</h1>
          <p className="text-sm text-muted-foreground">
            Locales físicos de la clínica donde se atiende a los pacientes.
          </p>
        </div>
        <NewBranchButton />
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
            placeholder="Nombre o dirección"
            className="h-10 w-64 rounded-md border border-input bg-background/60 px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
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
            <option value="">Todas</option>
            <option value="true">Activas</option>
            <option value="false">Inactivas</option>
          </select>
        </div>
        <button
          type="submit"
          className="h-10 rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80"
        >
          Filtrar
        </button>
        {(activeFilter || searchFilter) && (
          <Link
            href="/configuracion/sedes"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium text-right w-12">#</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Dirección</th>
                <th className="px-4 py-3 font-medium">Teléfono</th>
                <th className="px-4 py-3 font-medium text-right">Usuarios</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {branches.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    No hay sedes que coincidan con el filtro.
                  </td>
                </tr>
              )}
              {branches.map((b, idx) => (
                <tr
                  key={b.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 font-medium">{b.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{b.address ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {b.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {b.userCount}
                  </td>
                  <td className="px-4 py-3">
                    {b.active ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        Activa
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        Inactiva
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <EditBranchButton branch={b} />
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
