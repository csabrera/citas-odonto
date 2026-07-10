export type DocumentType = "RECIBO" | "BOLETA" | "FACTURA";
export type InvoiceStatus = "EMITIDA" | "ANULADA";
export type DiscountType = "FIXED" | "PERCENT";

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  RECIBO: "Recibo interno",
  BOLETA: "Boleta",
  FACTURA: "Factura",
};

export const DOCUMENT_TYPE_SERIES: Record<DocumentType, string> = {
  RECIBO: "R001",
  BOLETA: "B001",
  FACTURA: "F001",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  EMITIDA: "Emitida",
  ANULADA: "Anulada",
};

export interface PaymentMethodDto {
  id: string;
  code: string;
  name: string;
  active: boolean;
  requiresReference: boolean;
}

export interface InvoiceItemDto {
  id: string;
  serviceId: string | null;
  name: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
}

export interface PaymentDto {
  id: string;
  method: { id: string; code: string; name: string };
  amount: string;
  reference: string | null;
  receivedAt: string;
  receivedBy: { id: string; firstName: string; lastNamePaternal: string };
  voidedAt: string | null;
  voidReason: string | null;
}

export interface InvoiceSummaryDto {
  id: string;
  documentType: DocumentType;
  series: string;
  number: number;
  issueDate: string;
  patient: {
    id: string;
    firstName: string;
    lastNamePaternal: string;
    documentNumber: string;
  };
  branch: { id: string; name: string };
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  total: string;
  paidAmount: string;
  balance: string;
  status: InvoiceStatus;
  encounterId: string;
}

export interface InvoiceDetailDto extends InvoiceSummaryDto {
  discountType: DiscountType | null;
  discountValue: string | null;
  discountReason: string | null;
  notes: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdBy: { id: string; firstName: string; lastNamePaternal: string };
  createdAt: string;
  items: InvoiceItemDto[];
  payments: PaymentDto[];
}

export interface CreateInvoiceRequest {
  documentType: DocumentType;
  discountType?: DiscountType | null;
  discountValue?: string | null;
  discountReason?: string | null;
  notes?: string | null;
}

export interface CreatePaymentRequest {
  paymentMethodId: string;
  amount: string;
  reference?: string | null;
}

export interface VoidInvoiceRequest {
  voidReason: string;
}

export interface VoidPaymentRequest {
  voidReason: string;
}

export const IGV_RATE = 0.18;

export function computeInvoiceTotals(
  grossItemsTotal: number,
  discountType: DiscountType | null,
  discountValue: number | null
): { discountAmount: number; grossAfterDiscount: number; subtotal: number; taxAmount: number; total: number } {
  let discountAmount = 0;
  if (discountType && discountValue && discountValue > 0) {
    if (discountType === "FIXED") {
      discountAmount = Math.min(discountValue, grossItemsTotal);
    } else {
      const pct = Math.min(Math.max(discountValue, 0), 100);
      discountAmount = round2(grossItemsTotal * (pct / 100));
    }
  }
  const grossAfterDiscount = round2(grossItemsTotal - discountAmount);
  const subtotal = round2(grossAfterDiscount / (1 + IGV_RATE));
  const taxAmount = round2(grossAfterDiscount - subtotal);
  return {
    discountAmount: round2(discountAmount),
    grossAfterDiscount,
    subtotal,
    taxAmount,
    total: grossAfterDiscount,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
