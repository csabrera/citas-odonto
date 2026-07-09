import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  normalizePhone,
  validateDocumentNumber,
  validatePeruMobile,
  type PatientDetailDto,
  type PatientSummaryDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreatePatientDto } from "./dto/create-patient.dto";
import { UpdatePatientDto } from "./dto/update-patient.dto";
import { ListPatientsQueryDto } from "./dto/list-patients.dto";

const PATIENT_INCLUDE = {
  documentType: true,
  clinic: true,
  createdBy: true,
  branch: true,
} as const;

type PatientWithRelations = Prisma.PatientGetPayload<{ include: typeof PATIENT_INCLUDE }>;

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListPatientsQueryDto): Promise<PatientSummaryDto[]> {
    const where: Prisma.PatientWhereInput = { clinicId };
    if (query.active !== undefined) where.active = query.active;
    if (query.branchId) where.branchId = query.branchId;
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { firstName: { contains: s, mode: "insensitive" } },
        { lastNamePaternal: { contains: s, mode: "insensitive" } },
        { lastNameMaternal: { contains: s, mode: "insensitive" } },
        { documentNumber: { contains: s, mode: "insensitive" } },
        { phone: { contains: s, mode: "insensitive" } },
      ];
    }

    const patients = await this.prisma.patient.findMany({
      where,
      include: PATIENT_INCLUDE,
      orderBy: [{ active: "desc" }, { lastNamePaternal: "asc" }, { firstName: "asc" }],
    });
    return patients.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<PatientDetailDto> {
    const patient = await this.prisma.patient.findFirst({
      where: { id, clinicId },
      include: PATIENT_INCLUDE,
    });
    if (!patient) throw new NotFoundException("Paciente no encontrado");
    return toDetail(patient);
  }

  async create(
    clinicId: string,
    dto: CreatePatientDto,
    createdById: string
  ): Promise<PatientDetailDto> {
    const documentType = await this.prisma.documentType.findUnique({
      where: { code: dto.documentTypeCode.toUpperCase() },
    });
    if (!documentType || !documentType.active) {
      throw new BadRequestException("Tipo de documento inválido");
    }
    const docCheck = validateDocumentNumber(documentType.code, dto.documentNumber);
    if (!docCheck.ok) throw new BadRequestException(docCheck.message ?? "Documento inválido");
    const documentNumber = docCheck.normalized;

    const duplicated = await this.prisma.patient.findFirst({
      where: { clinicId, documentTypeId: documentType.id, documentNumber },
    });
    if (duplicated) {
      throw new ConflictException("Ya existe un paciente con ese documento en la clínica");
    }

    const birthDate = normalizeBirthDate(dto.birthDate);
    const phone = normalizePhoneOrNull(dto.phone, "phone");
    const emergencyContactPhone = normalizePhoneOrNull(
      dto.emergencyContactPhone,
      "emergencyContactPhone"
    );
    const branchId = await this.resolveBranchId(clinicId, dto.branchId);

    const patient = await this.prisma.patient.create({
      data: {
        clinicId,
        branchId,
        documentTypeId: documentType.id,
        documentNumber,
        firstName: normalizeName(dto.firstName),
        lastNamePaternal: normalizeName(dto.lastNamePaternal),
        lastNameMaternal: normalizeOptionalName(dto.lastNameMaternal),
        birthDate,
        gender: dto.gender ?? null,
        phone,
        email: normalizeEmail(dto.email),
        address: normalizeOptionalText(dto.address),
        emergencyContactName: normalizeOptionalName(dto.emergencyContactName),
        emergencyContactPhone,
        notes: normalizeOptionalText(dto.notes),
        createdById,
      },
      include: PATIENT_INCLUDE,
    });
    return toDetail(patient);
  }

  private async resolveBranchId(
    clinicId: string,
    branchId: string | null | undefined
  ): Promise<string | null> {
    if (branchId === undefined || branchId === null || branchId === "") return null;
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, clinicId },
    });
    if (!branch) throw new BadRequestException("Sede inválida para esta clínica");
    return branch.id;
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdatePatientDto
  ): Promise<PatientDetailDto> {
    const patient = await this.prisma.patient.findFirst({
      where: { id, clinicId },
    });
    if (!patient) throw new NotFoundException("Paciente no encontrado");

    const data: Prisma.PatientUpdateInput = {};
    if (dto.firstName !== undefined) data.firstName = normalizeName(dto.firstName);
    if (dto.lastNamePaternal !== undefined) {
      data.lastNamePaternal = normalizeName(dto.lastNamePaternal);
    }
    if (dto.lastNameMaternal !== undefined) {
      data.lastNameMaternal = normalizeOptionalName(dto.lastNameMaternal);
    }
    if (dto.birthDate !== undefined) data.birthDate = normalizeBirthDate(dto.birthDate);
    if (dto.gender !== undefined) data.gender = dto.gender;
    if (dto.phone !== undefined) data.phone = normalizePhoneOrNull(dto.phone, "phone");
    if (dto.email !== undefined) data.email = normalizeEmail(dto.email);
    if (dto.address !== undefined) data.address = normalizeOptionalText(dto.address);
    if (dto.emergencyContactName !== undefined) {
      data.emergencyContactName = normalizeOptionalName(dto.emergencyContactName);
    }
    if (dto.emergencyContactPhone !== undefined) {
      data.emergencyContactPhone = normalizePhoneOrNull(
        dto.emergencyContactPhone,
        "emergencyContactPhone"
      );
    }
    if (dto.notes !== undefined) data.notes = normalizeOptionalText(dto.notes);
    if (dto.branchId !== undefined) {
      const resolved = await this.resolveBranchId(clinicId, dto.branchId);
      if (resolved === null) {
        data.branch = { disconnect: true };
      } else {
        data.branch = { connect: { id: resolved } };
      }
    }
    if (dto.active !== undefined) data.active = dto.active;

    const updated = await this.prisma.patient.update({
      where: { id },
      data,
      include: PATIENT_INCLUDE,
    });
    return toDetail(updated);
  }
}

function normalizeName(value: string): string {
  return value.trim().toUpperCase();
}

function normalizeOptionalName(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim().toUpperCase();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeEmail(email: string | null | undefined): string | null {
  if (email === undefined || email === null) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizePhoneOrNull(
  raw: string | null | undefined,
  field: "phone" | "emergencyContactPhone"
): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const check = validatePeruMobile(trimmed);
  if (!check.ok) {
    throw new BadRequestException(
      `${field === "phone" ? "Teléfono" : "Teléfono de emergencia"}: ${check.message}`
    );
  }
  return normalizePhone(check.normalized);
}

function normalizeBirthDate(raw: Date | string | null | undefined): Date | null {
  if (raw === undefined || raw === null) return null;
  const date = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException("Fecha de nacimiento inválida");
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (date.getTime() > today.getTime()) {
    throw new BadRequestException("La fecha de nacimiento no puede ser futura");
  }
  return date;
}

function toSummary(patient: PatientWithRelations): PatientSummaryDto {
  return {
    id: patient.id,
    firstName: patient.firstName,
    lastNamePaternal: patient.lastNamePaternal,
    lastNameMaternal: patient.lastNameMaternal,
    documentType: {
      code: patient.documentType.code,
      name: patient.documentType.name,
    },
    documentNumber: patient.documentNumber,
    birthDate: patient.birthDate ? patient.birthDate.toISOString() : null,
    gender: (patient.gender as "M" | "F" | "O" | null) ?? null,
    phone: patient.phone,
    branch: patient.branch ? { id: patient.branch.id, name: patient.branch.name } : null,
    active: patient.active,
    createdAt: patient.createdAt.toISOString(),
  };
}

function toDetail(patient: PatientWithRelations): PatientDetailDto {
  return {
    ...toSummary(patient),
    email: patient.email,
    address: patient.address,
    emergencyContactName: patient.emergencyContactName,
    emergencyContactPhone: patient.emergencyContactPhone,
    notes: patient.notes,
    clinic: { id: patient.clinic.id, name: patient.clinic.name },
    createdBy: patient.createdBy
      ? {
          id: patient.createdBy.id,
          firstName: patient.createdBy.firstName,
          lastNamePaternal: patient.createdBy.lastNamePaternal,
        }
      : null,
    updatedAt: patient.updatedAt.toISOString(),
  };
}
