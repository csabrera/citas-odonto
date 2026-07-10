import Link from "next/link";
import { redirect } from "next/navigation";
import type {
  BranchDto,
  DocumentTypeDto,
  MeResponse,
  RoleDto,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { EditUserButton, NewUserButton } from "./user-dialogs";

export const dynamic = "force-dynamic";

interface SearchParams {
  roleCode?: string;
  branchId?: string;
  active?: string;
  search?: string;
}

async function fetchData(params: SearchParams) {
  const qs = new URLSearchParams();
  if (params.roleCode) qs.set("roleCode", params.roleCode);
  if (params.branchId) qs.set("branchId", params.branchId);
  if (params.active) qs.set("active", params.active);
  if (params.search) qs.set("search", params.search);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const me = await apiWithSession<MeResponse>("/auth/me");
  if (me.role.code !== "ADMIN") redirect("/panel");

  const [users, roles, branches, documentTypes] = await Promise.all([
    apiWithSession<UserSummaryDto[]>(`/users${suffix}`),
    apiWithSession<RoleDto[]>("/catalogs/roles"),
    apiWithSession<BranchDto[]>("/catalogs/branches"),
    api<DocumentTypeDto[]>("/catalogs/document-types"),
  ]);
  return { users, roles, branches, documentTypes, me };
}

export default async function UsersListPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { users, roles, branches, documentTypes, me } = await fetchData(searchParams);
  const activeFilter = searchParams.active ?? "";
  const roleFilter = searchParams.roleCode ?? "";
  const branchFilter = searchParams.branchId ?? "";
  const searchFilter = searchParams.search ?? "";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
          <p className="text-sm text-muted-foreground">
            Personal interno de la clínica (dentistas, recepción, etc.)
          </p>
        </div>
        <NewUserButton documentTypes={documentTypes} roles={roles} branches={branches} />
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
          <label htmlFor="roleCode" className="text-xs text-muted-foreground">
            Rol
          </label>
          <select
            id="roleCode"
            name="roleCode"
            defaultValue={roleFilter}
            className="h-10 w-40 appearance-none rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            {roles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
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
          className="h-10 rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80 transition-colors"
        >
          Filtrar
        </button>
        {(activeFilter || roleFilter || branchFilter || searchFilter) && (
          <Link
            href="/configuracion/usuarios"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium text-right w-12">#</th>
                <th className="px-4 py-3 font-medium">Usuario</th>
                <th className="px-4 py-3 font-medium">Documento</th>
                <th className="px-4 py-3 font-medium">Rol</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    No hay usuarios que coincidan con el filtro.
                  </td>
                </tr>
              )}
              {users.map((u, idx) => (
                <tr
                  key={u.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">
                      {u.firstName} {u.lastNamePaternal}
                      {u.lastNameMaternal ? ` ${u.lastNameMaternal}` : ""}
                    </p>
                    {u.email && (
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {u.documentType.code} · {u.documentNumber}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">
                      {u.role.code}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {u.branch?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {u.active ? (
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
                    {u.mustChangePassword && (
                      <p className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        clave pendiente
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <EditUserButton
                      user={u}
                      roles={roles}
                      branches={branches}
                      currentUserId={me.id}
                    />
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
