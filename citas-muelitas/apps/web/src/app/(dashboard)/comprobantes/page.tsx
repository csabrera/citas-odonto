import Link from "next/link";
import type {
  DocumentType,
  InvoiceStatus,
  InvoiceSummaryDto,
  MeResponse,
} from "@muelitas/shared-types";
import {
  DOCUMENT_TYPE_LABELS,
  INVOICE_STATUS_LABELS,
} from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

interface SearchParams {
  date?: string;
  status?: string;
  documentType?: string;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const statusStyle: Record<InvoiceStatus, string> = {
  EMITIDA: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  ANULADA: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

async function fetchData(params: SearchParams) {
  const dateFilter = params.date ?? todayIso();
  const qs = new URLSearchParams({ date: dateFilter });
  if (params.status) qs.set("status", params.status);
  if (params.documentType) qs.set("documentType", params.documentType);

  const [invoices, me] = await Promise.all([
    apiWithSession<InvoiceSummaryDto[]>(`/invoices?${qs.toString()}`),
    apiWithSession<MeResponse>("/auth/me"),
  ]);
  return { invoices, me, dateFilter };
}

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { invoices, dateFilter } = await fetchData(searchParams);

  const totalEmitido = invoices
    .filter((i) => i.status === "EMITIDA")
    .reduce((acc, i) => acc + Number(i.total), 0);
  const totalCobrado = invoices
    .filter((i) => i.status === "EMITIDA")
    .reduce((acc, i) => acc + Number(i.paidAmount), 0);
  const totalPendiente = invoices
    .filter((i) => i.status === "EMITIDA")
    .reduce((acc, i) => acc + Number(i.balance), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Comprobantes</h1>
        <p className="text-sm text-muted-foreground">
          {invoices.length} comprobante(s) para{" "}
          {new Date(dateFilter + "T00:00:00").toLocaleDateString("es-PE", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Emitido
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              S/ {totalEmitido.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Cobrado
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              S/ {totalCobrado.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Pendiente
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              S/ {totalPendiente.toFixed(2)}
            </p>
          </CardContent>
        </Card>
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
          <label htmlFor="documentType" className="text-xs text-muted-foreground">
            Tipo
          </label>
          <select
            id="documentType"
            name="documentType"
            defaultValue={searchParams.documentType ?? ""}
            className="h-10 w-44 rounded-md border border-input bg-background/60 px-3 pr-8 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((s) => (
              <option key={s} value={s}>
                {DOCUMENT_TYPE_LABELS[s]}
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
            {(Object.keys(INVOICE_STATUS_LABELS) as InvoiceStatus[]).map((s) => (
              <option key={s} value={s}>
                {INVOICE_STATUS_LABELS[s]}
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
        <Link
          href="/comprobantes"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Hoy
        </Link>
      </form>

      <Card>
        <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-12 px-4 py-3 text-right font-medium">#</th>
                <th className="px-4 py-3 font-medium">Nro</th>
                <th className="px-4 py-3 font-medium">Hora</th>
                <th className="px-4 py-3 font-medium">Paciente</th>
                <th className="px-4 py-3 font-medium">Sede</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Saldo</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    No hay comprobantes para los filtros seleccionados.
                  </td>
                </tr>
              )}
              {invoices.map((inv, idx) => (
                <tr
                  key={inv.id}
                  className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
                >
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <Link
                      href={`/comprobantes/${inv.id}`}
                      className="font-medium hover:text-primary hover:underline"
                    >
                      {inv.series}-{String(inv.number).padStart(6, "0")}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {DOCUMENT_TYPE_LABELS[inv.documentType]}
                    </p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {new Date(inv.issueDate).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    {inv.patient.firstName} {inv.patient.lastNamePaternal}
                    <p className="text-xs text-muted-foreground">
                      DNI {inv.patient.documentNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{inv.branch.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">S/ {inv.total}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span
                      className={
                        Number(inv.balance) === 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }
                    >
                      S/ {inv.balance}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle[inv.status]}`}
                    >
                      {INVOICE_STATUS_LABELS[inv.status]}
                    </span>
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
