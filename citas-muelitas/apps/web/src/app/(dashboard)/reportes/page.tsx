import Link from "next/link";
import { Receipt, Stethoscope, TrendingUp, Wallet } from "lucide-react";
import type {
  PaymentMethodDistributionDto,
  ReportSummaryDto,
  RevenueSeriesDto,
  TopDentistsResponse,
  TopServicesResponse,
} from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Money } from "@/components/ui/numeric";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { RevenueChart } from "./revenue-chart";
import { PaymentMethodsChart } from "./payment-methods-chart";
import { TopServicesChart } from "./top-services-chart";
import { RangePicker } from "./range-picker";

export const dynamic = "force-dynamic";

interface SearchParams {
  from?: string;
  to?: string;
  groupBy?: "day" | "month";
  preset?: string;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isoNDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function firstDayOfMonth(): string {
  const d = new Date();
  d.setDate(1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function firstDayOfYear(): string {
  const d = new Date();
  return `${d.getFullYear()}-01-01`;
}

function resolveRange(params: SearchParams): {
  from: string;
  to: string;
  groupBy: "day" | "month";
  preset: string;
} {
  const preset = params.preset ?? (params.from ? "custom" : "mes");
  const to = todayIso();
  let from = params.from ?? firstDayOfMonth();
  let groupBy: "day" | "month" = params.groupBy ?? "day";

  switch (preset) {
    case "hoy":
      from = to;
      groupBy = "day";
      break;
    case "7dias":
      from = isoNDaysAgo(6);
      groupBy = "day";
      break;
    case "mes":
      from = firstDayOfMonth();
      groupBy = "day";
      break;
    case "año":
      from = firstDayOfYear();
      groupBy = "month";
      break;
    case "custom":
      from = params.from ?? firstDayOfMonth();
      groupBy = params.groupBy ?? "day";
      break;
  }
  return { from, to: params.to ?? to, groupBy, preset };
}

async function safeFetch<T>(path: string, fallback: T): Promise<T> {
  try {
    return await apiWithSession<T>(path);
  } catch {
    return fallback;
  }
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { from, to, groupBy, preset } = resolveRange(searchParams);
  const qs = `from=${from}&to=${to}`;

  const [summary, revenue, methods, services, dentists] = await Promise.all([
    safeFetch<ReportSummaryDto>(`/reports/summary?${qs}`, emptySummary(from, to)),
    safeFetch<RevenueSeriesDto>(
      `/reports/revenue?${qs}&groupBy=${groupBy}`,
      emptyRevenue(from, to, groupBy)
    ),
    safeFetch<PaymentMethodDistributionDto>(
      `/reports/payment-methods?${qs}`,
      { from, to, total: "0.00", items: [] }
    ),
    safeFetch<TopServicesResponse>(
      `/reports/top-services?${qs}&limit=8`,
      { from, to, items: [] }
    ),
    safeFetch<TopDentistsResponse>(
      `/reports/top-dentists?${qs}&limit=8`,
      { from, to, items: [] }
    ),
  ]);

  return (
    <div className="space-y-8">
      <RangePicker preset={preset} from={from} to={to} groupBy={groupBy} />

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          tone="primary"
          icon={Receipt}
          label="Emitido"
          money={summary.emitido}
          hint={`${summary.comprobantesEmitidos} comprobante(s)`}
        />
        <KpiCard
          tone="success"
          icon={Wallet}
          label="Cobrado"
          money={summary.cobrado}
          hint={
            summary.emitido !== "0.00"
              ? `${percent(summary.cobrado, summary.emitido)}% del emitido`
              : "Sin emisiones en el rango"
          }
        />
        <KpiCard
          tone="warning"
          icon={TrendingUp}
          label="Saldo abierto"
          money={summary.saldoAbierto}
          hint="Cobros por realizar"
        />
        <KpiCard
          tone="brand"
          icon={Stethoscope}
          label="Atenciones"
          value={String(summary.atenciones)}
          hint={
            summary.atencionesSinFacturar > 0
              ? `${summary.atencionesSinFacturar} sin facturar`
              : "Todas facturadas"
          }
        />
      </div>

      {/* Revenue + Payment Methods */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard
            title={groupBy === "day" ? "Ingresos por día" : "Ingresos por mes"}
            subtitle={`Del ${formatLongDate(from)} al ${formatLongDate(to)}`}
            footer={
              <>
                <FooterMetric label="Emitido" value={<Money value={revenue.totals.emitido} />} />
                <FooterMetric label="Cobrado" value={<Money value={revenue.totals.cobrado} />} />
                <FooterMetric label="Comprobantes" value={<span className="num">{revenue.totals.count}</span>} />
              </>
            }
          >
            <RevenueChart series={revenue} />
          </ChartCard>
        </div>
        <ChartCard
          title="Método de pago"
          subtitle="Distribución del cobrado"
          footer={
            <FooterMetric label="Total cobrado" value={<Money value={methods.total} />} />
          }
        >
          <PaymentMethodsChart distribution={methods} />
        </ChartCard>
      </div>

      {/* Top services + Top dentists */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Top servicios" subtitle="Por monto facturado">
          {services.items.length === 0 ? (
            <EmptyBlock text="Sin datos para el rango seleccionado." />
          ) : (
            <TopServicesChart items={services.items} />
          )}
        </ChartCard>

        <ChartCard title="Top dentistas" subtitle="Por producción de atenciones">
          {dentists.items.length === 0 ? (
            <EmptyBlock text="Sin datos para el rango seleccionado." />
          ) : (
            <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
              <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-8 py-2 pr-2 text-right font-medium">#</th>
                  <th className="py-2 font-medium">Dentista</th>
                  <th className="py-2 text-right font-medium">Atenciones</th>
                  <th className="py-2 text-right font-medium">Producción</th>
                </tr>
              </thead>
              <tbody>
                {dentists.items.map((d, idx) => (
                  <tr key={d.dentistId} className="border-b border-border/40 last:border-b-0">
                    <td className="py-2 pr-2 text-right tabular-nums text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="py-2">
                      {d.firstName} {d.lastNamePaternal}
                    </td>
                    <td className="py-2 text-right">
                      <span className="num">{d.encounters}</span>
                    </td>
                    <td className="py-2 text-right">
                      <Money value={d.producedAmount} strong />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </ChartCard>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        Datos calculados sobre comprobantes emitidos y pagos activos en el
        rango. Las atenciones anuladas y comprobantes anulados no se incluyen.{" "}
        <Link href="/comprobantes" className="text-primary hover:underline">
          Ver comprobantes →
        </Link>
      </p>
    </div>
  );
}

/* ---------------- helpers ---------------- */

function emptySummary(from: string, to: string): ReportSummaryDto {
  return {
    from,
    to,
    emitido: "0.00",
    cobrado: "0.00",
    saldoAbierto: "0.00",
    descuentos: "0.00",
    igv: "0.00",
    comprobantesEmitidos: 0,
    comprobantesAnulados: 0,
    atenciones: 0,
    atencionesSinFacturar: 0,
    ticketPromedio: "0.00",
  };
}
function emptyRevenue(from: string, to: string, groupBy: "day" | "month"): RevenueSeriesDto {
  return {
    groupBy,
    from,
    to,
    points: [],
    totals: { emitido: "0.00", cobrado: "0.00", count: 0 },
  };
}
function percent(a: string, b: string): number {
  const na = Number(a);
  const nb = Number(b);
  if (!nb) return 0;
  return Math.round((na / nb) * 100);
}
function formatLongDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}

const KPI_TONES = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  brand: "bg-brand/10 text-brand",
} as const;

function KpiCard({
  icon: Icon,
  tone,
  label,
  value,
  money,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: keyof typeof KPI_TONES;
  label: string;
  value?: string;
  money?: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <span className={cn("grid h-10 w-10 place-items-center rounded-lg", KPI_TONES[tone])}>
            <Icon className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        <div className="mt-2 num text-2xl font-semibold tracking-tight text-foreground">
          {money !== undefined ? <Money value={money} strong /> : value}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function ChartCard({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <header className="border-b border-border/60 px-5 py-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </header>
      <div className="p-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center gap-6 border-t border-border/60 px-5 py-3">
          {footer}
        </div>
      )}
    </section>
  );
}

function FooterMetric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function EmptyBlock({ text }: { text: string }) {
  return (
    <div className="py-10 text-center text-sm text-muted-foreground">{text}</div>
  );
}
