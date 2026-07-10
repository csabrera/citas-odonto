import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  canEncounterTransition,
  type EncounterDetailDto,
  type EncounterServiceDto,
  type EncounterStatus,
  type EncounterSummaryDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  AddEncounterServiceDto,
  CreateEncounterDto,
  TransitionEncounterDto,
  UpdateEncounterDto,
} from "./dto/encounter.dto";

const ENCOUNTER_INCLUDE = {
  patient: true,
  dentist: true,
  branch: true,
  services: { include: { service: true }, orderBy: { createdAt: "asc" as const } },
  invoice: { select: { id: true, status: true } },
} as const;

type EncounterWithRelations = Prisma.EncounterGetPayload<{ include: typeof ENCOUNTER_INCLUDE }>;

export interface EncounterCaller {
  sub: string;
  roleCode: string;
}

interface ListQuery {
  date?: string;
  status?: EncounterStatus;
  dentistId?: string;
  branchId?: string;
  patientId?: string;
  hasInvoice?: "true" | "false";
}

@Injectable()
export class EncountersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListQuery): Promise<EncounterSummaryDto[]> {
    const where: Prisma.EncounterWhereInput = { clinicId };
    if (query.date) {
      const start = parseLocalDate(query.date);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      where.checkedInAt = { gte: start, lt: end };
    }
    if (query.status) where.status = query.status;
    if (query.dentistId) where.dentistId = query.dentistId;
    if (query.branchId) where.branchId = query.branchId;
    if (query.patientId) where.patientId = query.patientId;
    if (query.hasInvoice === "true") where.invoice = { is: {} };
    if (query.hasInvoice === "false") where.invoice = { is: null };

    const rows = await this.prisma.encounter.findMany({
      where,
      include: ENCOUNTER_INCLUDE,
      orderBy: { checkedInAt: "desc" },
    });
    return rows.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<EncounterDetailDto> {
    const row = await this.prisma.encounter.findFirst({
      where: { id, clinicId },
      include: ENCOUNTER_INCLUDE,
    });
    if (!row) throw new NotFoundException("Atención no encontrada");
    return toDetail(row);
  }

  async create(
    clinicId: string,
    dto: CreateEncounterDto,
    createdById: string
  ): Promise<EncounterDetailDto> {
    const [patient, dentist, branch] = await Promise.all([
      this.prisma.patient.findFirst({ where: { id: dto.patientId, clinicId } }),
      this.prisma.user.findFirst({
        where: { id: dto.dentistId, clinicId, active: true },
        include: { role: true },
      }),
      this.prisma.branch.findFirst({
        where: { id: dto.branchId, clinicId, active: true },
      }),
    ]);
    if (!patient) throw new BadRequestException("Paciente inválido");
    if (!dentist) throw new BadRequestException("Dentista inválido");
    if (dentist.role.code !== "DENTISTA") {
      throw new BadRequestException("El profesional asignado debe tener rol DENTISTA");
    }
    if (!branch) throw new BadRequestException("Sede inválida");

    let appointmentId: string | null = null;
    if (dto.appointmentId) {
      const appt = await this.prisma.appointment.findFirst({
        where: { id: dto.appointmentId, clinicId },
        include: { encounter: true },
      });
      if (!appt) throw new BadRequestException("Cita inválida");
      if (appt.patientId !== patient.id) {
        throw new BadRequestException("La cita no corresponde al paciente");
      }
      if (appt.encounter) {
        throw new ConflictException("La cita ya tiene una atención registrada");
      }
      if (appt.status === "CANCELLED" || appt.status === "NO_SHOW") {
        throw new BadRequestException(
          "No se puede hacer check-in de una cita cancelada o marcada como no asistió"
        );
      }
      appointmentId = appt.id;
    }

    const created = await this.prisma.encounter.create({
      data: {
        clinicId,
        branchId: branch.id,
        patientId: patient.id,
        dentistId: dentist.id,
        appointmentId,
        chiefComplaint: normalizeOptional(dto.chiefComplaint),
        createdById,
      },
      include: ENCOUNTER_INCLUDE,
    });

    if (appointmentId) {
      await this.prisma.appointment.update({
        where: { id: appointmentId },
        data: { status: "IN_PROGRESS" },
      });
    }
    return toDetail(created);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateEncounterDto,
    caller: EncounterCaller
  ): Promise<EncounterDetailDto> {
    const existing = await this.prisma.encounter.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Atención no encontrada");
    this.assertNotClosed(existing.status as EncounterStatus);
    this.assertClinicalWriter(caller, existing.dentistId);

    const updated = await this.prisma.encounter.update({
      where: { id },
      data: {
        chiefComplaint:
          dto.chiefComplaint !== undefined
            ? normalizeOptional(dto.chiefComplaint)
            : undefined,
        notes:
          dto.notes !== undefined ? normalizeOptional(dto.notes) : undefined,
      },
      include: ENCOUNTER_INCLUDE,
    });
    return toDetail(updated);
  }

  async transition(
    clinicId: string,
    id: string,
    dto: TransitionEncounterDto,
    caller: EncounterCaller
  ): Promise<EncounterDetailDto> {
    const existing = await this.prisma.encounter.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Atención no encontrada");

    const from = existing.status as EncounterStatus;
    const to = dto.status;
    if (!canEncounterTransition(from, to)) {
      throw new BadRequestException(`Transición inválida de ${from} a ${to}`);
    }

    this.assertTransitionPermission(caller, existing.dentistId, to);

    const now = new Date();
    const data: Prisma.EncounterUpdateInput = { status: to };
    if (to === "EN_TRIAJE") data.triagedAt = now;
    if (to === "EN_ATENCION") {
      data.startedAt = now;
      if (!existing.triagedAt) data.triagedAt = now;
    }
    if (to === "FINALIZADO") data.finishedAt = now;
    if (to === "CANCELADO") {
      data.cancelledAt = now;
      data.cancelReason = normalizeOptional(dto.cancelReason);
    }

    const updated = await this.prisma.encounter.update({
      where: { id },
      data,
      include: ENCOUNTER_INCLUDE,
    });

    if (existing.appointmentId) {
      if (to === "FINALIZADO") {
        await this.prisma.appointment.update({
          where: { id: existing.appointmentId },
          data: { status: "COMPLETED" },
        });
      } else if (to === "CANCELADO") {
        const appt = await this.prisma.appointment.findUnique({
          where: { id: existing.appointmentId },
        });
        if (appt && appt.status === "IN_PROGRESS") {
          await this.prisma.appointment.update({
            where: { id: existing.appointmentId },
            data: { status: "CONFIRMED" },
          });
        }
      }
    }
    return toDetail(updated);
  }

  async addService(
    clinicId: string,
    id: string,
    dto: AddEncounterServiceDto,
    caller: EncounterCaller
  ): Promise<EncounterDetailDto> {
    const existing = await this.prisma.encounter.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Atención no encontrada");
    this.assertNotClosed(existing.status as EncounterStatus);
    this.assertClinicalWriter(caller, existing.dentistId);

    const service = await this.prisma.service.findFirst({
      where: { id: dto.serviceId, clinicId, active: true },
    });
    if (!service) throw new BadRequestException("Servicio inválido");

    const unitPrice = dto.unitPrice ?? service.basePrice.toString();

    await this.prisma.encounterService.create({
      data: {
        encounterId: id,
        serviceId: service.id,
        quantity: dto.quantity ?? 1,
        unitPrice: new Prisma.Decimal(unitPrice),
        notes: normalizeOptional(dto.notes),
      },
    });

    const refreshed = await this.prisma.encounter.findFirst({
      where: { id },
      include: ENCOUNTER_INCLUDE,
    });
    return toDetail(refreshed!);
  }

  async removeService(
    clinicId: string,
    encounterId: string,
    serviceRowId: string,
    caller: EncounterCaller
  ): Promise<EncounterDetailDto> {
    const existing = await this.prisma.encounter.findFirst({
      where: { id: encounterId, clinicId },
    });
    if (!existing) throw new NotFoundException("Atención no encontrada");
    this.assertNotClosed(existing.status as EncounterStatus);
    this.assertClinicalWriter(caller, existing.dentistId);

    const row = await this.prisma.encounterService.findFirst({
      where: { id: serviceRowId, encounterId },
    });
    if (!row) throw new NotFoundException("Servicio no encontrado en la atención");

    await this.prisma.encounterService.delete({ where: { id: serviceRowId } });

    const refreshed = await this.prisma.encounter.findFirst({
      where: { id: encounterId },
      include: ENCOUNTER_INCLUDE,
    });
    return toDetail(refreshed!);
  }

  private assertNotClosed(status: EncounterStatus): void {
    if (status === "FINALIZADO" || status === "CANCELADO") {
      throw new BadRequestException(
        "No se puede modificar una atención finalizada o cancelada"
      );
    }
  }

  private assertClinicalWriter(caller: EncounterCaller, dentistId: string): void {
    if (caller.roleCode === "ADMIN") return;
    if (caller.roleCode === "DENTISTA" && caller.sub === dentistId) return;
    throw new ForbiddenException(
      "Solo el dentista asignado o ADMIN pueden modificar la atención"
    );
  }

  private assertTransitionPermission(
    caller: EncounterCaller,
    dentistId: string,
    to: EncounterStatus
  ): void {
    if (caller.roleCode === "ADMIN") return;
    if (to === "EN_TRIAJE") {
      if (caller.roleCode === "ASISTENTE" || caller.roleCode === "RECEPCION") return;
      throw new ForbiddenException("Solo recepción/asistente/admin pueden pasar a triaje");
    }
    if (to === "EN_ATENCION" || to === "FINALIZADO") {
      if (caller.roleCode === "DENTISTA" && caller.sub === dentistId) return;
      throw new ForbiddenException(
        "Solo el dentista asignado o ADMIN pueden avanzar la atención"
      );
    }
    if (to === "CANCELADO") {
      throw new ForbiddenException("Solo ADMIN puede cancelar una atención");
    }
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

function toServiceDto(row: {
  id: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  notes: string | null;
  createdAt: Date;
  service: { id: string; code: string; name: string };
}): EncounterServiceDto {
  const subtotal = row.unitPrice.mul(row.quantity);
  return {
    id: row.id,
    service: { id: row.service.id, code: row.service.code, name: row.service.name },
    quantity: row.quantity,
    unitPrice: row.unitPrice.toFixed(2),
    subtotal: subtotal.toFixed(2),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

function toSummary(e: EncounterWithRelations): EncounterSummaryDto {
  const total = e.services.reduce(
    (acc, row) => acc.add(row.unitPrice.mul(row.quantity)),
    new Prisma.Decimal(0)
  );
  return {
    id: e.id,
    status: e.status as EncounterStatus,
    checkedInAt: e.checkedInAt.toISOString(),
    patient: {
      id: e.patient.id,
      firstName: e.patient.firstName,
      lastNamePaternal: e.patient.lastNamePaternal,
      lastNameMaternal: e.patient.lastNameMaternal,
      documentNumber: e.patient.documentNumber,
      phone: e.patient.phone,
    },
    dentist: {
      id: e.dentist.id,
      firstName: e.dentist.firstName,
      lastNamePaternal: e.dentist.lastNamePaternal,
    },
    branch: { id: e.branch.id, name: e.branch.name },
    appointmentId: e.appointmentId,
    totalAmount: total.toFixed(2),
    serviceCount: e.services.length,
    chiefComplaint: e.chiefComplaint,
    hasInvoice: e.invoice !== null && e.invoice.status !== "ANULADA",
    invoiceId: e.invoice && e.invoice.status !== "ANULADA" ? e.invoice.id : null,
  };
}

function toDetail(e: EncounterWithRelations): EncounterDetailDto {
  return {
    ...toSummary(e),
    notes: e.notes,
    triagedAt: e.triagedAt?.toISOString() ?? null,
    startedAt: e.startedAt?.toISOString() ?? null,
    finishedAt: e.finishedAt?.toISOString() ?? null,
    cancelledAt: e.cancelledAt?.toISOString() ?? null,
    cancelReason: e.cancelReason,
    services: e.services.map(toServiceDto),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}
