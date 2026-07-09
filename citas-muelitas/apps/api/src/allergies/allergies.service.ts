import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AllergyDto, AllergySeverity } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreateAllergyDto, UpdateAllergyDto } from "./dto/allergy.dto";

const ALLERGY_INCLUDE = { createdBy: true } as const;
type AllergyWithRelations = Prisma.AllergyGetPayload<{ include: typeof ALLERGY_INCLUDE }>;

@Injectable()
export class AllergiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, patientId: string): Promise<AllergyDto[]> {
    await this.assertPatient(clinicId, patientId);
    const rows = await this.prisma.allergy.findMany({
      where: { clinicId, patientId },
      include: ALLERGY_INCLUDE,
      orderBy: [{ active: "desc" }, { severity: "asc" }, { substance: "asc" }],
    });
    return rows.map(toDto);
  }

  async create(
    clinicId: string,
    patientId: string,
    dto: CreateAllergyDto,
    createdById: string
  ): Promise<AllergyDto> {
    await this.assertPatient(clinicId, patientId);
    const created = await this.prisma.allergy.create({
      data: {
        clinicId,
        patientId,
        substance: dto.substance.trim().toUpperCase(),
        severity: dto.severity,
        reaction: normalizeOptional(dto.reaction),
        notes: normalizeOptional(dto.notes),
        createdById,
      },
      include: ALLERGY_INCLUDE,
    });
    return toDto(created);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateAllergyDto
  ): Promise<AllergyDto> {
    const existing = await this.prisma.allergy.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Alergia no encontrada");

    const data: Prisma.AllergyUpdateInput = {};
    if (dto.substance !== undefined) data.substance = dto.substance.trim().toUpperCase();
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.reaction !== undefined) data.reaction = normalizeOptional(dto.reaction);
    if (dto.notes !== undefined) data.notes = normalizeOptional(dto.notes);
    if (dto.active !== undefined) data.active = dto.active;

    const updated = await this.prisma.allergy.update({
      where: { id },
      data,
      include: ALLERGY_INCLUDE,
    });
    return toDto(updated);
  }

  private async assertPatient(clinicId: string, patientId: string): Promise<void> {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId },
      select: { id: true },
    });
    if (!patient) throw new NotFoundException("Paciente no encontrado");
  }
}

function normalizeOptional(v: string | null | undefined): string | null {
  if (v === undefined || v === null) return null;
  const t = v.trim();
  return t.length === 0 ? null : t;
}

function toDto(a: AllergyWithRelations): AllergyDto {
  return {
    id: a.id,
    substance: a.substance,
    severity: a.severity as AllergySeverity,
    reaction: a.reaction,
    notes: a.notes,
    active: a.active,
    createdBy: {
      id: a.createdBy.id,
      firstName: a.createdBy.firstName,
      lastNamePaternal: a.createdBy.lastNamePaternal,
    },
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}
