import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  MedicalHistoryEntryDto,
  MedicalHistoryType,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateMedicalHistoryEntryDto,
  VoidMedicalHistoryEntryDto,
} from "./dto/medical-history.dto";

@Injectable()
export class MedicalHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, patientId: string): Promise<MedicalHistoryEntryDto[]> {
    await this.assertPatient(clinicId, patientId);
    const rows = await this.prisma.medicalHistory.findMany({
      where: { clinicId, patientId },
      include: { authoredBy: true, voidedBy: true },
      orderBy: { authoredAt: "desc" },
    });
    return rows.map(toDto);
  }

  async create(
    clinicId: string,
    patientId: string,
    dto: CreateMedicalHistoryEntryDto,
    authoredById: string
  ): Promise<MedicalHistoryEntryDto> {
    await this.assertPatient(clinicId, patientId);
    const created = await this.prisma.medicalHistory.create({
      data: {
        clinicId,
        patientId,
        type: dto.type,
        title: dto.title.trim(),
        description: dto.description.trim(),
        authoredById,
      },
      include: { authoredBy: true, voidedBy: true },
    });
    return toDto(created);
  }

  async voidEntry(
    clinicId: string,
    id: string,
    dto: VoidMedicalHistoryEntryDto,
    voidedById: string
  ): Promise<MedicalHistoryEntryDto> {
    const entry = await this.prisma.medicalHistory.findFirst({
      where: { id, clinicId },
    });
    if (!entry) throw new NotFoundException("Entrada no encontrada");
    if (entry.voidedAt) throw new BadRequestException("La entrada ya está anulada");

    const updated = await this.prisma.medicalHistory.update({
      where: { id },
      data: {
        voidedAt: new Date(),
        voidedById,
        voidReason: dto.voidReason.trim(),
      },
      include: { authoredBy: true, voidedBy: true },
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

type MHEntry = {
  id: string;
  type: string;
  title: string;
  description: string;
  authoredAt: Date;
  voidedAt: Date | null;
  voidReason: string | null;
  authoredBy: { id: string; firstName: string; lastNamePaternal: string };
  voidedBy: { id: string; firstName: string; lastNamePaternal: string } | null;
};

function toDto(entry: MHEntry): MedicalHistoryEntryDto {
  return {
    id: entry.id,
    type: entry.type as MedicalHistoryType,
    title: entry.title,
    description: entry.description,
    authoredBy: {
      id: entry.authoredBy.id,
      firstName: entry.authoredBy.firstName,
      lastNamePaternal: entry.authoredBy.lastNamePaternal,
    },
    authoredAt: entry.authoredAt.toISOString(),
    voided: entry.voidedAt !== null,
    voidedAt: entry.voidedAt ? entry.voidedAt.toISOString() : null,
    voidedBy: entry.voidedBy
      ? {
          id: entry.voidedBy.id,
          firstName: entry.voidedBy.firstName,
          lastNamePaternal: entry.voidedBy.lastNamePaternal,
        }
      : null,
    voidReason: entry.voidReason,
  };
}

