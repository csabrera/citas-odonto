import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import type {
  EncounterDetailDto,
  InvoiceSummaryDto,
  MeResponse,
  ServiceSummaryDto,
} from "@muelitas/shared-types";
import { ENCOUNTER_STATUS_LABELS } from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { EncounterDetailView } from "./encounter-detail";
import { EmitInvoiceButton } from "./emit-invoice-button";

export const dynamic = "force-dynamic";

async function fetchData(id: string) {
  try {
    const [encounter, services, me] = await Promise.all([
      apiWithSession<EncounterDetailDto>(`/encounters/${id}`),
      apiWithSession<ServiceSummaryDto[]>("/services?active=true"),
      apiWithSession<MeResponse>("/auth/me"),
    ]);
    let invoices: InvoiceSummaryDto[] = [];
    try {
      invoices = await apiWithSession<InvoiceSummaryDto[]>(
        `/invoices?encounterId=${id}`
      );
    } catch {
      invoices = [];
    }
    return { encounter, services, me, invoice: invoices[0] ?? null };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function EncounterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { encounter, services, me, invoice } = await fetchData(params.id);
  const canEmit =
    !invoice &&
    encounter.status === "FINALIZADO" &&
    encounter.services.length > 0 &&
    (me.role.code === "ADMIN" || me.role.code === "RECEPCION");
  const totalGross = encounter.services
    .reduce((acc, row) => acc + Number(row.unitPrice) * row.quantity, 0)
    .toFixed(2);

  return (
    <div className="space-y-6">
      <Link
        href="/atenciones"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a atenciones
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Atención — {ENCOUNTER_STATUS_LABELS[encounter.status]}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            <Link
              href={`/pacientes/${encounter.patient.id}`}
              className="hover:text-primary hover:underline"
            >
              {encounter.patient.firstName} {encounter.patient.lastNamePaternal}
              {encounter.patient.lastNameMaternal
                ? ` ${encounter.patient.lastNameMaternal}`
                : ""}
            </Link>
          </h1>
          <p className="text-sm text-muted-foreground">
            DNI {encounter.patient.documentNumber} · Dentista {encounter.dentist.firstName}{" "}
            {encounter.dentist.lastNamePaternal} · Sede {encounter.branch.name}
          </p>
          <p className="text-xs text-muted-foreground">
            Check-in:{" "}
            {new Date(encounter.checkedInAt).toLocaleString("es-PE", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {invoice && (
            <Link
              href={`/comprobantes/${invoice.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-card/60 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <FileText className="h-3.5 w-3.5" />
              {invoice.series}-{String(invoice.number).padStart(6, "0")}
            </Link>
          )}
          {canEmit && (
            <EmitInvoiceButton encounterId={encounter.id} totalGross={totalGross} />
          )}
        </div>
      </div>

      {canEmit && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300/60 bg-emerald-50 px-4 py-3 text-sm shadow-sm dark:border-emerald-500/40 dark:bg-emerald-500/10">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="font-medium text-emerald-900 dark:text-emerald-100">
                Atención lista para facturar
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Total S/ {totalGross} · Emite el comprobante para poder cobrar al paciente.
              </p>
            </div>
          </div>
          <EmitInvoiceButton encounterId={encounter.id} totalGross={totalGross} />
        </div>
      )}

      {encounter.status === "FINALIZADO" &&
        !invoice &&
        !canEmit &&
        encounter.services.length > 0 && (
          <div className="rounded-lg border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm dark:border-amber-500/40 dark:bg-amber-500/10">
            <p className="font-medium text-amber-900 dark:text-amber-100">
              Atención finalizada — pendiente de facturar
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Total S/ {totalGross}. Recepción o Admin pueden emitir el comprobante para cobrar.
            </p>
          </div>
        )}

      <EncounterDetailView encounter={encounter} services={services} me={me} />
    </div>
  );
}
