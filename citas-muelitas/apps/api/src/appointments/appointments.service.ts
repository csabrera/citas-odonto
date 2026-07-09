import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  APPOINTMENT_ACTIVE_STATUSES,
  canTransition,
  type AppointmentDetailDto,
  type AppointmentStatus,
  type AppointmentSummaryDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  ChangeAppointmentStatusDto,
} from "./dto/appointment.dto";
import { ListAppointmentsQueryDto } from "./dto/list-appointments.dto";

const APPT_INCLUDE = {
  patient: true,
  dentist: true,
  service: true,
  branch: true,
  createdBy: true,
} as const;

type ApptWithRelations = Prisma.AppointmentGetPayload<{ include: typeof APPT_INCLUDE }>;

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    clinicId: string,
    query: ListAppointmentsQueryDto
  ): Promise<AppointmentSummaryDto[]> {
    const where: Prisma.AppointmentWhereInput = { clinicId };
    if (query.date) {
      const start = parseLocalDate(query.date);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      where.startsAt = { gte: start, lt: end };
    } else if (query.dateFrom || query.dateTo) {
      where.startsAt = {};
      if (query.dateFrom) {
        (where.startsAt as Prisma.DateTimeFilter).gte = parseLocalDate(query.dateFrom);
      }
      if (query.dateTo) {
        const end = parseLocalDate(query.dateTo);
        end.setDate(end.getDate() + 1);
        (where.startsAt as Prisma.DateTimeFilter).lt = end;
      }
    }
    if (query.dentistId) where.dentistId = query.dentistId;
    if (query.branchId) where.branchId = query.branchId;
    if (query.patientId) where.patientId = query.patientId;
    if (query.status) where.status = query.status;

    const rows = await this.prisma.appointment.findMany({
      where,
      include: APPT_INCLUDE,
      orderBy: { startsAt: "asc" },
    });
    return rows.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<AppointmentDetailDto> {
    const appt = await this.prisma.appointment.findFirst({
      where: { id, clinicId },
      include: APPT_INCLUDE,
    });
    if (!appt) throw new NotFoundException("Cita no encontrada");
    return toDetail(appt);
  }

  async create(
    clinicId: string,
    dto: CreateAppointmentDto,
    createdById: string
  ): Promise<AppointmentDetailDto> {
    const [patient, dentist, branch, service] = await this.validateReferences(
      clinicId,
      dto.patientId,
      dto.dentistId,
      dto.branchId,
      dto.serviceId ?? null
    );

    const durationMinutes =
      service?.estimatedDurationMinutes ?? dto.durationMinutes;
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

    await this.assertNoOverlap(dentist.id, startsAt, endsAt, null);

    const appt = await this.prisma.appointment.create({
      data: {
        clinicId,
        branchId: branch.id,
        patientId: patient.id,
        dentistId: dentist.id,
        serviceId: service?.id ?? null,
        startsAt,
        endsAt,
        durationMinutes,
        status: "SCHEDULED",
        notes: normalizeOptional(dto.notes),
        createdById,
      },
      include: APPT_INCLUDE,
    });
    return toDetail(appt);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateAppointmentDto
  ): Promise<AppointmentDetailDto> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Cita no encontrada");
    if (!APPOINTMENT_ACTIVE_STATUSES.includes(existing.status as AppointmentStatus)) {
      throw new BadRequestException(
        "Solo puedes editar citas en estado activo (reservada, confirmada, en atención)"
      );
    }

    const patientId = dto.patientId ?? existing.patientId;
    const dentistId = dto.dentistId ?? existing.dentistId;
    const branchId = dto.branchId ?? existing.branchId;
    const serviceId = dto.serviceId !== undefined ? dto.serviceId : existing.serviceId;

    const [, dentist, , service] = await this.validateReferences(
      clinicId,
      patientId,
      dentistId,
      branchId,
      serviceId
    );

    let durationMinutes = existing.durationMinutes;
    if (dto.durationMinutes !== undefined) {
      durationMinutes = dto.durationMinutes;
    } else if (service && service.id !== existing.serviceId) {
      durationMinutes = service.estimatedDurationMinutes;
    }
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : existing.startsAt;
    const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

    if (
      startsAt.getTime() !== existing.startsAt.getTime() ||
      dentistId !== existing.dentistId ||
      durationMinutes !== existing.durationMinutes
    ) {
      await this.assertNoOverlap(dentist.id, startsAt, endsAt, id);
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        patientId,
        dentistId,
        branchId,
        serviceId,
        startsAt,
        endsAt,
        durationMinutes,
        notes: dto.notes !== undefined ? normalizeOptional(dto.notes) : undefined,
      },
      include: APPT_INCLUDE,
    });
    return toDetail(updated);
  }

  async changeStatus(
    clinicId: string,
    id: string,
    dto: ChangeAppointmentStatusDto,
    caller: { sub: string; roleCode: string }
  ): Promise<AppointmentDetailDto> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Cita no encontrada");

    const from = existing.status as AppointmentStatus;
    const to = dto.status as AppointmentStatus;
    if (!canTransition(from, to)) {
      throw new BadRequestException(`Transición inválida de ${from} a ${to}`);
    }

    if (caller.roleCode === "DENTISTA") {
      if (existing.dentistId !== caller.sub) {
        throw new ForbiddenException(
          "Como dentista solo puedes actualizar el estado de tus propias citas"
        );
      }
      if (!(to === "IN_PROGRESS" || to === "COMPLETED")) {
        throw new ForbiddenException(
          "Como dentista solo puedes iniciar o finalizar la atención"
        );
      }
    }

    const cancelReason =
      to === "CANCELLED" ? normalizeOptional(dto.cancelReason) : null;

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: to, cancelReason },
      include: APPT_INCLUDE,
    });
    return toDetail(updated);
  }

  private async validateReferences(
    clinicId: string,
    patientId: string,
    dentistId: string,
    branchId: string,
    serviceId: string | null
  ) {
    const [patient, dentist, branch, service] = await Promise.all([
      this.prisma.patient.findFirst({ where: { id: patientId, clinicId } }),
      this.prisma.user.findFirst({
        where: { id: dentistId, clinicId, active: true },
        include: { role: true },
      }),
      this.prisma.branch.findFirst({ where: { id: branchId, clinicId, active: true } }),
      serviceId
        ? this.prisma.service.findFirst({
            where: { id: serviceId, clinicId, active: true },
          })
        : Promise.resolve(null),
    ]);
    if (!patient) throw new BadRequestException("Paciente inválido");
    if (!dentist) throw new BadRequestException("Dentista inválido");
    if (dentist.role.code !== "DENTISTA") {
      throw new BadRequestException("El profesional asignado debe tener rol DENTISTA");
    }
    if (!branch) throw new BadRequestException("Sede inválida");
    if (serviceId && !service) throw new BadRequestException("Servicio inválido");
    return [patient, dentist, branch, service] as const;
  }

  private async assertNoOverlap(
    dentistId: string,
    startsAt: Date,
    endsAt: Date,
    excludeId: string | null
  ): Promise<void> {
    const conflict = await this.prisma.appointment.findFirst({
      where: {
        dentistId,
        status: { in: APPOINTMENT_ACTIVE_STATUSES },
        id: excludeId ? { not: excludeId } : undefined,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      include: { patient: true },
    });
    if (conflict) {
      throw new ConflictException(
        `El dentista ya tiene una cita en ese horario con ${conflict.patient.firstName} ${conflict.patient.lastNamePaternal}`
      );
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

function toSummary(a: ApptWithRelations): AppointmentSummaryDto {
  return {
    id: a.id,
    startsAt: a.startsAt.toISOString(),
    endsAt: a.endsAt.toISOString(),
    durationMinutes: a.durationMinutes,
    status: a.status as AppointmentStatus,
    patient: {
      id: a.patient.id,
      firstName: a.patient.firstName,
      lastNamePaternal: a.patient.lastNamePaternal,
      lastNameMaternal: a.patient.lastNameMaternal,
      phone: a.patient.phone,
    },
    dentist: {
      id: a.dentist.id,
      firstName: a.dentist.firstName,
      lastNamePaternal: a.dentist.lastNamePaternal,
    },
    service: a.service ? { id: a.service.id, name: a.service.name } : null,
    branch: { id: a.branch.id, name: a.branch.name },
  };
}

function toDetail(a: ApptWithRelations): AppointmentDetailDto {
  return {
    ...toSummary(a),
    notes: a.notes,
    cancelReason: a.cancelReason,
    createdBy: a.createdBy
      ? {
          id: a.createdBy.id,
          firstName: a.createdBy.firstName,
          lastNamePaternal: a.createdBy.lastNamePaternal,
        }
      : null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}
