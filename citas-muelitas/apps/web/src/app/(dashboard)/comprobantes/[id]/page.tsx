import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type {
  InvoiceDetailDto,
  MeResponse,
  PaymentMethodDto,
} from "@muelitas/shared-types";
import {
  DOCUMENT_TYPE_LABELS,
  INVOICE_STATUS_LABELS,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { Card, CardContent } from "@/components/ui/card";
import { InvoiceDetailView } from "./invoice-detail";

export const dynamic = "force-dynamic";

async function fetchData(id: string) {
  try {
    const [invoice, paymentMethods, me] = await Promise.all([
      apiWithSession<InvoiceDetailDto>(`/invoices/${id}`),
      apiWithSession<PaymentMethodDto[]>("/catalogs/payment-methods"),
      apiWithSession<MeResponse>("/auth/me"),
    ]);
    return { invoice, paymentMethods, me };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function InvoiceDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { invoice, paymentMethods, me } = await fetchData(params.id);

  return (
    <div className="space-y-6">
      <Link
        href="/comprobantes"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a comprobantes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            {DOCUMENT_TYPE_LABELS[invoice.documentType]} — {INVOICE_STATUS_LABELS[invoice.status]}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight tabular-nums">
            {invoice.series}-{String(invoice.number).padStart(6, "0")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {invoice.patient.firstName} {invoice.patient.lastNamePaternal} · DNI{" "}
            {invoice.patient.documentNumber} · Sede {invoice.branch.name}
          </p>
          <p className="text-xs text-muted-foreground">
            Emitido:{" "}
            {new Date(invoice.issueDate).toLocaleString("es-PE", {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · por {invoice.createdBy.firstName} {invoice.createdBy.lastNamePaternal}
          </p>
        </div>
        <Link
          href={`/atenciones/${invoice.encounterId}`}
          className="text-sm text-muted-foreground hover:text-primary hover:underline"
        >
          Ver atención de origen →
        </Link>
      </div>

      {invoice.status === "ANULADA" && (
        <Card>
          <CardContent className="border-l-4 border-l-destructive bg-destructive/10 p-4 text-sm text-destructive">
            <p className="font-medium">Comprobante anulado</p>
            {invoice.voidReason && <p className="mt-1">Motivo: {invoice.voidReason}</p>}
            {invoice.voidedAt && (
              <p className="mt-1 text-xs">
                Anulado el{" "}
                {new Date(invoice.voidedAt).toLocaleString("es-PE", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <InvoiceDetailView
        invoice={invoice}
        paymentMethods={paymentMethods}
        me={me}
      />
    </div>
  );
}
