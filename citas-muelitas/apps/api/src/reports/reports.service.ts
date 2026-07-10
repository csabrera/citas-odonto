import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  PaymentMethodDistributionDto,
  ReportSummaryDto,
  RevenueGroupBy,
  RevenueSeriesDto,
  TopDentistsResponse,
  TopServicesResponse,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";

interface Range {
  from: string;
  to: string;
}

function parseLocalDate(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function validateRange(r: Range): { start: Date; end: Date } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.from) || !/^\d{4}-\d{2}-\d{2}$/.test(r.to)) {
    throw new BadRequestException("Fechas inválidas (usa YYYY-MM-DD)");
  }
  const start = parseLocalDate(r.from);
  const endExclusive = parseLocalDate(r.to);
  endExclusive.setDate(endExclusive.getDate() + 1);
  if (start.getTime() >= endExclusive.getTime()) {
    throw new BadRequestException("`from` debe ser anterior o igual a `to`");
  }
  return { start, end: endExclusive };
}

const D0 = () => new Prisma.Decimal(0);

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(clinicId: string, range: Range): Promise<ReportSummaryDto> {
    const { start, end } = validateRange(range);

    const [invoices, payments, encountersFinalizadas, pendientes] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { clinicId, issueDate: { gte: start, lt: end } },
        select: {
          id: true,
          status: true,
          total: true,
          taxAmount: true,
          discountAmount: true,
        },
      }),
      this.prisma.payment.findMany({
        where: {
          voidedAt: null,
          receivedAt: { gte: start, lt: end },
          invoice: { clinicId, status: "EMITIDA" },
        },
        select: { amount: true },
      }),
      this.prisma.encounter.count({
        where: {
          clinicId,
          status: "FINALIZADO",
          finishedAt: { gte: start, lt: end },
        },
      }),
      this.prisma.encounter.count({
        where: {
          clinicId,
          status: "FINALIZADO",
          finishedAt: { gte: start, lt: end },
          invoice: null,
        },
      }),
    ]);

    const activeInvoices = invoices.filter((i) => i.status === "EMITIDA");
    const emitido = activeInvoices.reduce((acc, i) => acc.add(i.total), D0());
    const igv = activeInvoices.reduce((acc, i) => acc.add(i.taxAmount), D0());
    const descuentos = activeInvoices.reduce(
      (acc, i) => acc.add(i.discountAmount),
      D0()
    );
    const cobrado = payments.reduce((acc, p) => acc.add(p.amount), D0());
    const saldoAbierto = emitido.sub(cobrado);
    const comprobantesEmitidos = activeInvoices.length;
    const comprobantesAnulados = invoices.filter((i) => i.status === "ANULADA").length;
    const ticket =
      comprobantesEmitidos > 0
        ? emitido.div(comprobantesEmitidos)
        : D0();

    return {
      from: range.from,
      to: range.to,
      emitido: emitido.toFixed(2),
      cobrado: cobrado.toFixed(2),
      saldoAbierto: saldoAbierto.toFixed(2),
      descuentos: descuentos.toFixed(2),
      igv: igv.toFixed(2),
      comprobantesEmitidos,
      comprobantesAnulados,
      atenciones: encountersFinalizadas,
      atencionesSinFacturar: pendientes,
      ticketPromedio: ticket.toFixed(2),
    };
  }

  async revenue(
    clinicId: string,
    range: Range,
    groupBy: RevenueGroupBy
  ): Promise<RevenueSeriesDto> {
    const { start, end } = validateRange(range);

    const [invoices, payments] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          clinicId,
          status: "EMITIDA",
          issueDate: { gte: start, lt: end },
        },
        select: { issueDate: true, total: true },
      }),
      this.prisma.payment.findMany({
        where: {
          voidedAt: null,
          receivedAt: { gte: start, lt: end },
          invoice: { clinicId, status: "EMITIDA" },
        },
        select: { receivedAt: true, amount: true },
      }),
    ]);

    const buckets = new Map<
      string,
      { cobrado: Prisma.Decimal; emitido: Prisma.Decimal; count: number }
    >();

    const enumerateBuckets = (): string[] => {
      const out: string[] = [];
      const cursor = new Date(start);
      const endBound = new Date(end);
      endBound.setDate(endBound.getDate() - 1);
      while (cursor.getTime() <= endBound.getTime()) {
        out.push(bucketKey(cursor, groupBy));
        if (groupBy === "day") cursor.setDate(cursor.getDate() + 1);
        else cursor.setMonth(cursor.getMonth() + 1);
      }
      return Array.from(new Set(out));
    };

    for (const key of enumerateBuckets()) {
      buckets.set(key, { cobrado: D0(), emitido: D0(), count: 0 });
    }

    for (const inv of invoices) {
      const key = bucketKey(inv.issueDate, groupBy);
      const acc = buckets.get(key) ?? { cobrado: D0(), emitido: D0(), count: 0 };
      acc.emitido = acc.emitido.add(inv.total);
      acc.count += 1;
      buckets.set(key, acc);
    }
    for (const p of payments) {
      const key = bucketKey(p.receivedAt, groupBy);
      const acc = buckets.get(key) ?? { cobrado: D0(), emitido: D0(), count: 0 };
      acc.cobrado = acc.cobrado.add(p.amount);
      buckets.set(key, acc);
    }

    const orderedKeys = Array.from(buckets.keys()).sort();
    const points = orderedKeys.map((k) => {
      const v = buckets.get(k)!;
      return {
        bucket: k,
        cobrado: v.cobrado.toFixed(2),
        emitido: v.emitido.toFixed(2),
        count: v.count,
      };
    });

    const totalEmitido = invoices.reduce((acc, i) => acc.add(i.total), D0());
    const totalCobrado = payments.reduce((acc, p) => acc.add(p.amount), D0());

    return {
      groupBy,
      from: range.from,
      to: range.to,
      points,
      totals: {
        emitido: totalEmitido.toFixed(2),
        cobrado: totalCobrado.toFixed(2),
        count: invoices.length,
      },
    };
  }

  async paymentMethods(
    clinicId: string,
    range: Range
  ): Promise<PaymentMethodDistributionDto> {
    const { start, end } = validateRange(range);

    const payments = await this.prisma.payment.findMany({
      where: {
        voidedAt: null,
        receivedAt: { gte: start, lt: end },
        invoice: { clinicId, status: "EMITIDA" },
      },
      include: { method: true },
    });

    const byMethod = new Map<
      string,
      { name: string; amount: Prisma.Decimal; count: number }
    >();
    for (const p of payments) {
      const acc =
        byMethod.get(p.method.code) ?? {
          name: p.method.name,
          amount: D0(),
          count: 0,
        };
      acc.amount = acc.amount.add(p.amount);
      acc.count += 1;
      byMethod.set(p.method.code, acc);
    }
    const total = Array.from(byMethod.values()).reduce(
      (acc, v) => acc.add(v.amount),
      D0()
    );
    const items = Array.from(byMethod.entries())
      .map(([code, v]) => ({
        code,
        name: v.name,
        amount: v.amount.toFixed(2),
        count: v.count,
        percentage: total.gt(0)
          ? Number(v.amount.div(total).mul(100).toFixed(1))
          : 0,
      }))
      .sort((a, b) => Number(b.amount) - Number(a.amount));

    return {
      from: range.from,
      to: range.to,
      total: total.toFixed(2),
      items,
    };
  }

  async topServices(
    clinicId: string,
    range: Range,
    limit: number
  ): Promise<TopServicesResponse> {
    const { start, end } = validateRange(range);

    const items = await this.prisma.invoiceItem.findMany({
      where: {
        invoice: {
          clinicId,
          status: "EMITIDA",
          issueDate: { gte: start, lt: end },
        },
      },
      select: {
        serviceId: true,
        name: true,
        quantity: true,
        subtotal: true,
        invoiceId: true,
      },
    });

    const agg = new Map<
      string,
      {
        serviceId: string | null;
        name: string;
        quantity: number;
        amount: Prisma.Decimal;
        invoiceIds: Set<string>;
      }
    >();
    for (const it of items) {
      const key = it.serviceId ?? `name:${it.name}`;
      const acc =
        agg.get(key) ?? {
          serviceId: it.serviceId,
          name: it.name,
          quantity: 0,
          amount: D0(),
          invoiceIds: new Set<string>(),
        };
      acc.quantity += it.quantity;
      acc.amount = acc.amount.add(it.subtotal);
      acc.invoiceIds.add(it.invoiceId);
      agg.set(key, acc);
    }

    const result = Array.from(agg.values())
      .map((v) => ({
        serviceId: v.serviceId,
        name: v.name,
        quantity: v.quantity,
        amount: v.amount.toFixed(2),
        invoiceCount: v.invoiceIds.size,
      }))
      .sort((a, b) => Number(b.amount) - Number(a.amount))
      .slice(0, Math.max(1, Math.min(limit, 100)));

    return { from: range.from, to: range.to, items: result };
  }

  async topDentists(
    clinicId: string,
    range: Range,
    limit: number
  ): Promise<TopDentistsResponse> {
    const { start, end } = validateRange(range);

    const encounters = await this.prisma.encounter.findMany({
      where: {
        clinicId,
        status: "FINALIZADO",
        finishedAt: { gte: start, lt: end },
      },
      select: {
        id: true,
        dentistId: true,
        dentist: { select: { firstName: true, lastNamePaternal: true } },
        services: { select: { quantity: true, unitPrice: true } },
      },
    });

    const agg = new Map<
      string,
      {
        firstName: string;
        lastNamePaternal: string;
        encounters: number;
        amount: Prisma.Decimal;
      }
    >();

    for (const e of encounters) {
      const acc =
        agg.get(e.dentistId) ?? {
          firstName: e.dentist.firstName,
          lastNamePaternal: e.dentist.lastNamePaternal,
          encounters: 0,
          amount: D0(),
        };
      acc.encounters += 1;
      for (const s of e.services) {
        acc.amount = acc.amount.add(s.unitPrice.mul(s.quantity));
      }
      agg.set(e.dentistId, acc);
    }

    const result = Array.from(agg.entries())
      .map(([dentistId, v]) => ({
        dentistId,
        firstName: v.firstName,
        lastNamePaternal: v.lastNamePaternal,
        encounters: v.encounters,
        producedAmount: v.amount.toFixed(2),
      }))
      .sort((a, b) => Number(b.producedAmount) - Number(a.producedAmount))
      .slice(0, Math.max(1, Math.min(limit, 100)));

    return { from: range.from, to: range.to, items: result };
  }
}

function bucketKey(d: Date, groupBy: RevenueGroupBy): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  if (groupBy === "month") return `${y}-${m}`;
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
