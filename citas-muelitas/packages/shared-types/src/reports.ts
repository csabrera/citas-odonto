export type RevenueGroupBy = "day" | "month";

export interface ReportRangeInput {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD (inclusive)
}

export interface ReportSummaryDto {
  from: string;
  to: string;
  emitido: string;         // total facturado (invoices EMITIDA)
  cobrado: string;         // total pagos activos
  saldoAbierto: string;    // emitido - cobrado
  descuentos: string;
  igv: string;
  comprobantesEmitidos: number;
  comprobantesAnulados: number;
  atenciones: number;      // encounters FINALIZADO en el rango
  atencionesSinFacturar: number;
  ticketPromedio: string;
}

export interface RevenuePoint {
  bucket: string;          // "YYYY-MM-DD" o "YYYY-MM"
  cobrado: string;
  emitido: string;
  count: number;           // # comprobantes emitidos en el bucket
}

export interface RevenueSeriesDto {
  groupBy: RevenueGroupBy;
  from: string;
  to: string;
  points: RevenuePoint[];
  totals: { cobrado: string; emitido: string; count: number };
}

export interface PaymentMethodShare {
  code: string;
  name: string;
  amount: string;
  count: number;
  percentage: number;      // 0-100
}

export interface PaymentMethodDistributionDto {
  from: string;
  to: string;
  total: string;
  items: PaymentMethodShare[];
}

export interface TopServiceDto {
  serviceId: string | null;
  name: string;
  quantity: number;
  amount: string;
  invoiceCount: number;
}

export interface TopServicesResponse {
  from: string;
  to: string;
  items: TopServiceDto[];
}

export interface TopDentistDto {
  dentistId: string;
  firstName: string;
  lastNamePaternal: string;
  encounters: number;
  producedAmount: string;  // suma unitPrice * quantity de encounter_services
}

export interface TopDentistsResponse {
  from: string;
  to: string;
  items: TopDentistDto[];
}
