import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  computeInvoiceTotals,
  DOCUMENT_TYPE_SERIES,
  type DiscountType,
  type DocumentType,
  type InvoiceDetailDto,
  type InvoiceItemDto,
  type InvoiceStatus,
  type InvoiceSummaryDto,
  type PaymentDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateInvoiceDto,
  CreatePaymentDto,
  VoidInvoiceDto,
  VoidPaymentDto,
} from "./dto/invoice.dto";

const INVOICE_INCLUDE = {
  patient: true,
  branch: true,
  createdBy: true,
  voidedBy: true,
  items: { orderBy: { createdAt: "asc" as const } },
  payments: {
    include: { method: true, receivedBy: true },
    orderBy: { receivedAt: "asc" as const },
  },
} as const;

type InvoiceWithRelations = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_INCLUDE }>;

interface ListQuery {
  date?: string;
  status?: InvoiceStatus;
  documentType?: DocumentType;
  patientId?: string;
  encounterId?: string;
}

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListQuery): Promise<InvoiceSummaryDto[]> {
    const where: Prisma.InvoiceWhereInput = { clinicId };
    if (query.date) {
      const start = parseLocalDate(query.date);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      where.issueDate = { gte: start, lt: end };
    }
    if (query.status) where.status = query.status;
    if (query.documentType) where.documentType = query.documentType;
    if (query.patientId) where.patientId = query.patientId;
    if (query.encounterId) where.encounterId = query.encounterId;

    const rows = await this.prisma.invoice.findMany({
      where,
      include: INVOICE_INCLUDE,
      orderBy: { issueDate: "desc" },
    });
    return rows.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<InvoiceDetailDto> {
    const row = await this.prisma.invoice.findFirst({
      where: { id, clinicId },
      include: INVOICE_INCLUDE,
    });
    if (!row) throw new NotFoundException("Comprobante no encontrado");
    return toDetail(row);
  }

  async createFromEncounter(
    clinicId: string,
    encounterId: string,
    dto: CreateInvoiceDto,
    createdById: string
  ): Promise<InvoiceDetailDto> {
    const encounter = await this.prisma.encounter.findFirst({
      where: { id: encounterId, clinicId },
      include: {
        services: { include: { service: true } },
        invoice: true,
      },
    });
    if (!encounter) throw new NotFoundException("Atención no encontrada");
    if (encounter.status !== "FINALIZADO") {
      throw new BadRequestException(
        "Solo se puede facturar una atención finalizada"
      );
    }
    if (encounter.invoice) {
      throw new ConflictException("La atención ya tiene un comprobante emitido");
    }
    if (encounter.services.length === 0) {
      throw new BadRequestException(
        "La atención no tiene servicios registrados para facturar"
      );
    }

    const grossItemsTotal = encounter.services.reduce(
      (acc, row) => acc + Number(row.unitPrice) * row.quantity,
      0
    );

    const discountValueNumber = dto.discountValue ? Number(dto.discountValue) : null;
    const discountType = (dto.discountType as DiscountType | undefined) ?? null;
    if (
      discountValueNumber !== null &&
      discountType === "PERCENT" &&
      (discountValueNumber < 0 || discountValueNumber > 100)
    ) {
      throw new BadRequestException("Descuento en porcentaje debe estar entre 0 y 100");
    }
    if (
      discountValueNumber !== null &&
      discountType === "FIXED" &&
      discountValueNumber > grossItemsTotal
    ) {
      throw new BadRequestException(
        "Descuento fijo no puede ser mayor al total de la atención"
      );
    }

    const totals = computeInvoiceTotals(
      round2(grossItemsTotal),
      discountType,
      discountValueNumber
    );

    const documentType = dto.documentType as DocumentType;
    const series = DOCUMENT_TYPE_SERIES[documentType];

    const invoice = await this.prisma.$transaction(async (tx) => {
      const last = await tx.invoice.findFirst({
        where: { clinicId, series },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      const number = (last?.number ?? 0) + 1;

      return tx.invoice.create({
        data: {
          clinicId,
          branchId: encounter.branchId,
          encounterId: encounter.id,
          patientId: encounter.patientId,
          documentType,
          series,
          number,
          issueDate: new Date(),
          discountType: discountType ?? null,
          discountValue:
            discountValueNumber !== null
              ? new Prisma.Decimal(discountValueNumber)
              : null,
          discountAmount: new Prisma.Decimal(totals.discountAmount),
          discountReason: normalizeOptional(dto.discountReason),
          subtotal: new Prisma.Decimal(totals.subtotal),
          taxAmount: new Prisma.Decimal(totals.taxAmount),
          total: new Prisma.Decimal(totals.total),
          notes: normalizeOptional(dto.notes),
          createdById,
          items: {
            create: encounter.services.map((row) => ({
              serviceId: row.service.id,
              name: row.service.name,
              quantity: row.quantity,
              unitPrice: row.unitPrice,
              subtotal: new Prisma.Decimal(
                Number(row.unitPrice) * row.quantity
              ),
            })),
          },
        },
        include: INVOICE_INCLUDE,
      });
    });

    return toDetail(invoice);
  }

  async voidInvoice(
    clinicId: string,
    id: string,
    dto: VoidInvoiceDto,
    voidedById: string
  ): Promise<InvoiceDetailDto> {
    const existing = await this.prisma.invoice.findFirst({
      where: { id, clinicId },
      include: { payments: true },
    });
    if (!existing) throw new NotFoundException("Comprobante no encontrado");
    if (existing.status === "ANULADA") {
      throw new BadRequestException("El comprobante ya está anulado");
    }
    const activePayments = existing.payments.filter((p) => !p.voidedAt);
    if (activePayments.length > 0) {
      throw new BadRequestException(
        "Anula primero los pagos registrados antes de anular el comprobante"
      );
    }
    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        status: "ANULADA",
        voidedAt: new Date(),
        voidedById,
        voidReason: dto.voidReason.trim(),
      },
      include: INVOICE_INCLUDE,
    });
    return toDetail(updated);
  }

  async addPayment(
    clinicId: string,
    invoiceId: string,
    dto: CreatePaymentDto,
    receivedById: string
  ): Promise<InvoiceDetailDto> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, clinicId },
      include: { payments: true },
    });
    if (!invoice) throw new NotFoundException("Comprobante no encontrado");
    if (invoice.status === "ANULADA") {
      throw new BadRequestException("No se puede cobrar sobre un comprobante anulado");
    }

    const method = await this.prisma.paymentMethod.findFirst({
      where: { id: dto.paymentMethodId, active: true },
    });
    if (!method) throw new BadRequestException("Método de pago inválido");
    if (method.requiresReference && !dto.reference?.trim()) {
      throw new BadRequestException(
        `El método ${method.name} requiere número de referencia`
      );
    }

    const amountNumber = Number(dto.amount);
    if (amountNumber <= 0) {
      throw new BadRequestException("El monto debe ser mayor a cero");
    }

    const paidSoFar = invoice.payments
      .filter((p) => !p.voidedAt)
      .reduce((acc, p) => acc + Number(p.amount), 0);
    const balance = round2(Number(invoice.total) - paidSoFar);
    if (round2(amountNumber) > balance + 0.001) {
      throw new BadRequestException(
        `El monto excede el saldo pendiente (S/ ${balance.toFixed(2)})`
      );
    }

    await this.prisma.payment.create({
      data: {
        invoiceId,
        paymentMethodId: method.id,
        amount: new Prisma.Decimal(round2(amountNumber)),
        reference: normalizeOptional(dto.reference),
        receivedById,
      },
    });

    const refreshed = await this.prisma.invoice.findFirst({
      where: { id: invoiceId },
      include: INVOICE_INCLUDE,
    });
    return toDetail(refreshed!);
  }

  async voidPayment(
    clinicId: string,
    invoiceId: string,
    paymentId: string,
    dto: VoidPaymentDto,
    voidedById: string
  ): Promise<InvoiceDetailDto> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, clinicId },
    });
    if (!invoice) throw new NotFoundException("Comprobante no encontrado");
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, invoiceId },
    });
    if (!payment) throw new NotFoundException("Pago no encontrado");
    if (payment.voidedAt) throw new BadRequestException("El pago ya está anulado");

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        voidedAt: new Date(),
        voidedById,
        voidReason: dto.voidReason.trim(),
      },
    });

    const refreshed = await this.prisma.invoice.findFirst({
      where: { id: invoiceId },
      include: INVOICE_INCLUDE,
    });
    return toDetail(refreshed!);
  }

  async listPaymentMethods() {
    const rows = await this.prisma.paymentMethod.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
    return rows.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      active: m.active,
      requiresReference: m.requiresReference,
    }));
  }
}

function parseLocalDate(yyyyMmDd: string): Date {
  const [year, month, day] = yyyyMmDd.split("-").map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

function normalizeOptional(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const t = value.trim();
  return t.length === 0 ? null : t;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toItem(item: {
  id: string;
  serviceId: string | null;
  name: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  subtotal: Prisma.Decimal;
}): InvoiceItemDto {
  return {
    id: item.id,
    serviceId: item.serviceId,
    name: item.name,
    quantity: item.quantity,
    unitPrice: item.unitPrice.toFixed(2),
    subtotal: item.subtotal.toFixed(2),
  };
}

function toPayment(p: InvoiceWithRelations["payments"][number]): PaymentDto {
  return {
    id: p.id,
    method: { id: p.method.id, code: p.method.code, name: p.method.name },
    amount: p.amount.toFixed(2),
    reference: p.reference,
    receivedAt: p.receivedAt.toISOString(),
    receivedBy: {
      id: p.receivedBy.id,
      firstName: p.receivedBy.firstName,
      lastNamePaternal: p.receivedBy.lastNamePaternal,
    },
    voidedAt: p.voidedAt?.toISOString() ?? null,
    voidReason: p.voidReason,
  };
}

function toSummary(inv: InvoiceWithRelations): InvoiceSummaryDto {
  const paid = inv.payments
    .filter((p) => !p.voidedAt)
    .reduce((acc, p) => acc.add(p.amount), new Prisma.Decimal(0));
  const balance = inv.total.sub(paid);
  return {
    id: inv.id,
    documentType: inv.documentType as DocumentType,
    series: inv.series,
    number: inv.number,
    issueDate: inv.issueDate.toISOString(),
    patient: {
      id: inv.patient.id,
      firstName: inv.patient.firstName,
      lastNamePaternal: inv.patient.lastNamePaternal,
      documentNumber: inv.patient.documentNumber,
    },
    branch: { id: inv.branch.id, name: inv.branch.name },
    subtotal: inv.subtotal.toFixed(2),
    discountAmount: inv.discountAmount.toFixed(2),
    taxAmount: inv.taxAmount.toFixed(2),
    total: inv.total.toFixed(2),
    paidAmount: paid.toFixed(2),
    balance: balance.toFixed(2),
    status: inv.status as InvoiceStatus,
    encounterId: inv.encounterId,
  };
}

function toDetail(inv: InvoiceWithRelations): InvoiceDetailDto {
  return {
    ...toSummary(inv),
    discountType: (inv.discountType as DiscountType | null) ?? null,
    discountValue: inv.discountValue?.toFixed(2) ?? null,
    discountReason: inv.discountReason,
    notes: inv.notes,
    voidedAt: inv.voidedAt?.toISOString() ?? null,
    voidReason: inv.voidReason,
    createdBy: {
      id: inv.createdBy.id,
      firstName: inv.createdBy.firstName,
      lastNamePaternal: inv.createdBy.lastNamePaternal,
    },
    createdAt: inv.createdAt.toISOString(),
    items: inv.items.map(toItem),
    payments: inv.payments.map(toPayment),
  };
}
