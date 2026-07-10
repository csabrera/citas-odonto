"use server";

import { revalidatePath } from "next/cache";
import type {
  CreateInvoiceRequest,
  CreatePaymentRequest,
  InvoiceDetailDto,
  VoidInvoiceRequest,
  VoidPaymentRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
  invoiceId?: string;
}

export async function emitInvoiceFromEncounterAction(
  encounterId: string,
  input: CreateInvoiceRequest
): Promise<ActionResult> {
  try {
    const invoice = await apiWithSession<InvoiceDetailDto>(
      `/encounters/${encounterId}/invoice`,
      { method: "POST", body: input }
    );
    revalidatePath(`/atenciones/${encounterId}`);
    revalidatePath("/comprobantes");
    return { ok: true, invoiceId: invoice.id };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo emitir el comprobante.") };
  }
}

export async function addPaymentAction(
  invoiceId: string,
  input: CreatePaymentRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<InvoiceDetailDto>(`/invoices/${invoiceId}/payments`, {
      method: "POST",
      body: input,
    });
    revalidatePath(`/comprobantes/${invoiceId}`);
    revalidatePath("/comprobantes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo registrar el pago.") };
  }
}

export async function voidPaymentAction(
  invoiceId: string,
  paymentId: string,
  input: VoidPaymentRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<InvoiceDetailDto>(
      `/invoices/${invoiceId}/payments/${paymentId}/void`,
      { method: "POST", body: input }
    );
    revalidatePath(`/comprobantes/${invoiceId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo anular el pago.") };
  }
}

export async function voidInvoiceAction(
  invoiceId: string,
  input: VoidInvoiceRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<InvoiceDetailDto>(`/invoices/${invoiceId}/void`, {
      method: "POST",
      body: input,
    });
    revalidatePath(`/comprobantes/${invoiceId}`);
    revalidatePath("/comprobantes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo anular el comprobante.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return err.message || "La atención ya tiene un comprobante.";
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
