import type { MeResponse } from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { readAccessToken } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

async function getMe(): Promise<MeResponse> {
  const token = readAccessToken();
  return api<MeResponse>("/auth/me", { accessToken: token });
}

export default async function PanelPage() {
  const me = await getMe();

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
        <KpiCard label="Citas hoy" value="—" hint="Se activa en M5" />
        <KpiCard label="Pacientes nuevos" value="—" hint="Se activa en M3" />
        <KpiCard label="Ingresos del día" value="—" hint="Se activa en M6" />
        <KpiCard label="Tasa de asistencia" value="—" hint="Se activa en M2" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sesión activa</CardTitle>
          <CardDescription>Datos del usuario autenticado (fuente: /auth/me).</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <Row label="ID">{me.id}</Row>
          <Row label="Documento">
            {me.documentType.code} · {me.documentNumber}
          </Row>
          <Row label="Rol">
            {me.role.name} <span className="text-muted-foreground">({me.role.code})</span>
          </Row>
          <Row label="Clínica">{me.clinic.name}</Row>
          <Row label="Sede">{me.branch ? me.branch.name : "—"}</Row>
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 py-1.5 last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground/90">{children}</span>
    </div>
  );
}
