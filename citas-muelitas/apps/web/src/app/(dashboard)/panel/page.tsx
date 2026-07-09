import Link from "next/link";
import { Cake, Calendar, Users, Stethoscope, ClipboardList, KeyRound, ArrowUpRight } from "lucide-react";
import type { DashboardKpisDto, MeResponse } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { navFor } from "@/lib/nav";

export const dynamic = "force-dynamic";

async function fetchData() {
  const [me, kpis] = await Promise.all([
    apiWithSession<MeResponse>("/auth/me"),
    apiWithSession<DashboardKpisDto>("/dashboard/kpis"),
  ]);
  return { me, kpis };
}

export default async function PanelPage() {
  const { me, kpis } = await fetchData();
  const links = navFor(me.role.code).filter((l) => l.href !== "/panel");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Hola, {me.firstName} 👋
        </h1>
        <p className="text-sm text-muted-foreground">
          {me.clinic.name}
          {me.branch ? ` · ${me.branch.name}` : ""}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<Calendar className="h-4 w-4" />}
          label="Citas hoy"
          value={kpis.appointments.todayTotal}
          hint={`${kpis.appointments.upcomingIn7Days} en los próximos 7 días`}
          href="/citas"
        />
        <KpiCard
          icon={<Users className="h-4 w-4" />}
          label="Pacientes activos"
          value={kpis.patients.active}
          hint={`${kpis.patients.total} en total`}
          href="/pacientes"
        />
        <KpiCard
          icon={<Stethoscope className="h-4 w-4" />}
          label="Personal activo"
          value={kpis.staff.totalActive}
          hint={kpis.staff.byRole
            .slice(0, 3)
            .map((r) => `${r.count} ${r.code}`)
            .join(" · ")}
        />
        <KpiCard
          icon={<ClipboardList className="h-4 w-4" />}
          label="Servicios activos"
          value={kpis.services.totalActive}
          hint={`en ${kpis.services.byCategory.length} categoría(s)`}
        />
      </div>

      {kpis.pending.usersWithPasswordChangeDue > 0 && me.role.code === "ADMIN" && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex items-center gap-3 p-4">
            <KeyRound className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <div className="flex-1 text-sm">
              <strong className="text-amber-800 dark:text-amber-300">
                {kpis.pending.usersWithPasswordChangeDue} usuario(s)
              </strong>{" "}
              <span className="text-muted-foreground">
                tienen clave pendiente de cambio en su primer ingreso.
              </span>
            </div>
            <Link
              href="/configuracion/usuarios?active=true"
              className="text-sm text-primary hover:underline"
            >
              Ver usuarios
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Servicios por categoría</CardTitle>
            <CardDescription>
              Distribución del catálogo activo de la clínica.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {kpis.services.byCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay servicios activos. Ve a Servicios para crear el catálogo.
              </p>
            ) : (
              kpis.services.byCategory.map((c) => (
                <Bar key={c.id} label={c.name} count={c.count} max={kpis.services.totalActive} />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cake className="h-4 w-4 text-primary" />
              Cumpleaños de hoy
            </CardTitle>
            <CardDescription>
              {kpis.patients.birthdaysTodayCount === 0
                ? "Sin cumpleaños hoy."
                : `${kpis.patients.birthdaysTodayCount} paciente(s).`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {kpis.patients.birthdaysToday.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0"
              >
                <div>
                  <p className="font-medium">
                    {p.firstName} {p.lastNamePaternal}
                    {p.lastNameMaternal ? ` ${p.lastNameMaternal}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.age !== null ? `${p.age} años` : "—"}
                    {p.phone ? ` · ${p.phone}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Accesos rápidos</CardTitle>
            <CardDescription>Módulos disponibles para tu rol.</CardDescription>
          </CardHeader>
          <CardContent>
            {links.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aún no hay módulos habilitados para tu rol.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="group flex items-center justify-between rounded-lg border border-border/60 bg-card/50 px-4 py-3 transition-colors hover:border-primary/60 hover:bg-accent/40"
                  >
                    <span className="text-sm font-medium">{link.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sesión</CardTitle>
            <CardDescription>Datos del usuario autenticado.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1.5 text-sm">
            <Row label="Documento">
              {me.documentType.code} · {me.documentNumber}
            </Row>
            <Row label="Rol">{me.role.name}</Row>
            <Row label="Sede">{me.branch ? me.branch.name : "—"}</Row>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
  href?: string;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className="text-muted-foreground">{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{hint}</p>
    </>
  );
  if (href) {
    return (
      <Link
        href={href}
        className="group rounded-xl border border-border/60 bg-card text-card-foreground shadow-sm p-5 transition-colors hover:border-primary/60 hover:bg-accent/30"
      >
        {inner}
      </Link>
    );
  }
  return (
    <Card>
      <CardContent className="p-5">{inner}</CardContent>
    </Card>
  );
}

function Bar({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-foreground/90">{label}</span>
        <span className="tabular-nums text-muted-foreground">{count}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-1 last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground/90">{children}</span>
    </div>
  );
}
