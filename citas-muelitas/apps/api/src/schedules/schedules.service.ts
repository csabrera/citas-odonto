import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  timeRangesOverlap,
  timeToMinutes,
  type DentistScheduleDto,
  type Weekday,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateDentistScheduleDto,
  UpdateDentistScheduleDto,
} from "./dto/schedule.dto";

const INCLUDE = { branch: true } as const;
type ScheduleWithRelations = Prisma.DentistScheduleGetPayload<{ include: typeof INCLUDE }>;

@Injectable()
export class SchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  async listByDentist(
    clinicId: string,
    dentistId: string
  ): Promise<DentistScheduleDto[]> {
    await this.assertDentist(clinicId, dentistId);
    const rows = await this.prisma.dentistSchedule.findMany({
      where: { clinicId, dentistId },
      include: INCLUDE,
      orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
    });
    return rows.map(toDto);
  }

  async create(
    clinicId: string,
    dentistId: string,
    dto: CreateDentistScheduleDto
  ): Promise<DentistScheduleDto> {
    await this.assertDentist(clinicId, dentistId);
    await this.assertBranch(clinicId, dto.branchId);
    this.assertRange(dto.startTime, dto.endTime);

    await this.assertNoOverlap(
      clinicId,
      dentistId,
      dto.weekday,
      dto.startTime,
      dto.endTime,
      null
    );

    const created = await this.prisma.dentistSchedule.create({
      data: {
        clinicId,
        dentistId,
        branchId: dto.branchId,
        weekday: dto.weekday,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
      include: INCLUDE,
    });
    return toDto(created);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateDentistScheduleDto
  ): Promise<DentistScheduleDto> {
    const existing = await this.prisma.dentistSchedule.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Horario no encontrado");

    const data: Prisma.DentistScheduleUpdateInput = {};
    let branchId = existing.branchId;
    let weekday = existing.weekday;
    let startTime = existing.startTime;
    let endTime = existing.endTime;

    if (dto.branchId !== undefined) {
      await this.assertBranch(clinicId, dto.branchId);
      data.branch = { connect: { id: dto.branchId } };
      branchId = dto.branchId;
    }
    if (dto.weekday !== undefined) {
      data.weekday = dto.weekday;
      weekday = dto.weekday;
    }
    if (dto.startTime !== undefined) {
      startTime = dto.startTime;
      data.startTime = dto.startTime;
    }
    if (dto.endTime !== undefined) {
      endTime = dto.endTime;
      data.endTime = dto.endTime;
    }
    if (dto.active !== undefined) data.active = dto.active;

    this.assertRange(startTime, endTime);

    if (
      dto.branchId !== undefined ||
      dto.weekday !== undefined ||
      dto.startTime !== undefined ||
      dto.endTime !== undefined
    ) {
      await this.assertNoOverlap(
        clinicId,
        existing.dentistId,
        weekday,
        startTime,
        endTime,
        id
      );
    }

    const updated = await this.prisma.dentistSchedule.update({
      where: { id },
      data,
      include: INCLUDE,
    });
    void branchId;
    return toDto(updated);
  }

  async remove(clinicId: string, id: string): Promise<void> {
    const existing = await this.prisma.dentistSchedule.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Horario no encontrado");
    await this.prisma.dentistSchedule.delete({ where: { id } });
  }

  private async assertDentist(clinicId: string, dentistId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: dentistId, clinicId },
      include: { role: true },
    });
    if (!user) throw new NotFoundException("Colaborador no encontrado");
    if (user.role.code !== "DENTISTA") {
      throw new BadRequestException("El usuario no tiene rol DENTISTA");
    }
  }

  private async assertBranch(clinicId: string, branchId: string): Promise<void> {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, clinicId, active: true },
    });
    if (!branch) throw new BadRequestException("Sede inválida");
  }

  private assertRange(startTime: string, endTime: string): void {
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      throw new BadRequestException("La hora de fin debe ser mayor que la de inicio");
    }
  }

  private async assertNoOverlap(
    clinicId: string,
    dentistId: string,
    weekday: number,
    startTime: string,
    endTime: string,
    excludeId: string | null
  ): Promise<void> {
    const rows = await this.prisma.dentistSchedule.findMany({
      where: {
        clinicId,
        dentistId,
        weekday,
        active: true,
        id: excludeId ? { not: excludeId } : undefined,
      },
    });
    const conflict = rows.find((r) =>
      timeRangesOverlap(r.startTime, r.endTime, startTime, endTime)
    );
    if (conflict) {
      throw new ConflictException(
        `Solapa con horario existente ${conflict.startTime}-${conflict.endTime}`
      );
    }
  }
}

function toDto(s: ScheduleWithRelations): DentistScheduleDto {
  return {
    id: s.id,
    dentistId: s.dentistId,
    branch: { id: s.branch.id, name: s.branch.name },
    weekday: s.weekday as Weekday,
    startTime: s.startTime,
    endTime: s.endTime,
    active: s.active,
    createdAt: s.createdAt.toISOString(),
  };
}
