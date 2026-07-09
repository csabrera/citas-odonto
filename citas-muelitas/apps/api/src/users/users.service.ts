import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import * as argon2 from "argon2";
import {
  validateDocumentNumber,
  type UserDetailDto,
  type UserSummaryDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { ListUsersQueryDto } from "./dto/list-users.dto";

const USER_INCLUDE = {
  documentType: true,
  role: true,
  branch: true,
  clinic: true,
  specialties: { include: { specialty: true } },
} as const;

type UserWithRelations = Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListUsersQueryDto): Promise<UserSummaryDto[]> {
    const where: Prisma.UserWhereInput = { clinicId };
    if (query.active !== undefined) where.active = query.active;
    if (query.roleCode) where.role = { code: query.roleCode };
    if (query.branchId) where.branchId = query.branchId;
    if (query.specialtyId) {
      where.specialties = { some: { specialtyId: query.specialtyId } };
    }
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { firstName: { contains: s, mode: "insensitive" } },
        { lastNamePaternal: { contains: s, mode: "insensitive" } },
        { lastNameMaternal: { contains: s, mode: "insensitive" } },
        { documentNumber: { contains: s, mode: "insensitive" } },
        { email: { contains: s, mode: "insensitive" } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      include: USER_INCLUDE,
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
    });
    return users.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<UserDetailDto> {
    const user = await this.prisma.user.findFirst({
      where: { id, clinicId },
      include: USER_INCLUDE,
    });
    if (!user) throw new NotFoundException("Usuario no encontrado");
    return toDetail(user);
  }

  async create(clinicId: string, dto: CreateUserDto): Promise<UserDetailDto> {
    const [documentType, role, branch] = await Promise.all([
      this.prisma.documentType.findUnique({ where: { code: dto.documentTypeCode } }),
      this.prisma.role.findUnique({ where: { code: dto.roleCode } }),
      dto.branchId ? this.prisma.branch.findUnique({ where: { id: dto.branchId } }) : null,
    ]);

    if (!documentType || !documentType.active) {
      throw new BadRequestException("Tipo de documento inválido");
    }
    if (!role) throw new BadRequestException("Rol inválido");
    if (dto.branchId && (!branch || branch.clinicId !== clinicId)) {
      throw new BadRequestException("Sede inválida para esta clínica");
    }

    const check = validateDocumentNumber(documentType.code, dto.documentNumber);
    if (!check.ok) throw new BadRequestException(check.message ?? "Documento inválido");
    const documentNumber = check.normalized;

    const duplicated = await this.prisma.user.findFirst({
      where: {
        clinicId,
        documentTypeId: documentType.id,
        documentNumber,
      },
    });
    if (duplicated) {
      throw new ConflictException("Ya existe un usuario con ese documento en la clínica");
    }

    const specialtyIds = await this.validateSpecialtyIds(dto.specialtyIds ?? []);

    const initialPassword = documentNumber;
    const passwordHash = await argon2.hash(initialPassword, { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: {
        clinicId,
        documentTypeId: documentType.id,
        documentNumber,
        firstName: normalizeName(dto.firstName),
        lastNamePaternal: normalizeName(dto.lastNamePaternal),
        lastNameMaternal: normalizeOptionalName(dto.lastNameMaternal),
        email: normalizeEmail(dto.email),
        passwordHash,
        roleId: role.id,
        branchId: dto.branchId ?? null,
        active: dto.active ?? true,
        mustChangePassword: true,
        specialties: specialtyIds.length
          ? { create: specialtyIds.map((specialtyId) => ({ specialtyId })) }
          : undefined,
      },
      include: USER_INCLUDE,
    });
    return toDetail(user);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateUserDto,
    currentUserId: string
  ): Promise<UserDetailDto> {
    const user = await this.prisma.user.findFirst({
      where: { id, clinicId },
      include: USER_INCLUDE,
    });
    if (!user) throw new NotFoundException("Usuario no encontrado");

    const data: Prisma.UserUpdateInput = {};
    if (dto.firstName !== undefined) data.firstName = normalizeName(dto.firstName);
    if (dto.lastNamePaternal !== undefined) {
      data.lastNamePaternal = normalizeName(dto.lastNamePaternal);
    }
    if (dto.lastNameMaternal !== undefined) {
      data.lastNameMaternal = normalizeOptionalName(dto.lastNameMaternal);
    }
    if (dto.email !== undefined) data.email = normalizeEmail(dto.email);

    if (dto.roleCode !== undefined) {
      const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
      if (!role) throw new BadRequestException("Rol inválido");
      if (user.role.code === "ADMIN" && role.code !== "ADMIN") {
        await this.assertNotLastAdmin(clinicId, id);
      }
      data.role = { connect: { id: role.id } };
    }

    if (dto.branchId !== undefined) {
      if (dto.branchId === null) {
        data.branch = { disconnect: true };
      } else {
        const branch = await this.prisma.branch.findUnique({ where: { id: dto.branchId } });
        if (!branch || branch.clinicId !== clinicId) {
          throw new BadRequestException("Sede inválida para esta clínica");
        }
        data.branch = { connect: { id: branch.id } };
      }
    }

    if (dto.active !== undefined) {
      if (id === currentUserId && dto.active === false) {
        throw new ForbiddenException("No puedes desactivarte a ti mismo");
      }
      if (dto.active === false && user.role.code === "ADMIN") {
        await this.assertNotLastAdmin(clinicId, id);
      }
      data.active = dto.active;
    }

    let specialtyIds: string[] | undefined;
    if (dto.specialtyIds !== undefined) {
      specialtyIds = await this.validateSpecialtyIds(dto.specialtyIds);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const patched = await tx.user.update({
        where: { id },
        data,
        include: USER_INCLUDE,
      });
      if (specialtyIds !== undefined) {
        await tx.userSpecialty.deleteMany({ where: { userId: id } });
        if (specialtyIds.length > 0) {
          await tx.userSpecialty.createMany({
            data: specialtyIds.map((specialtyId) => ({ userId: id, specialtyId })),
          });
        }
        return tx.user.findUniqueOrThrow({ where: { id }, include: USER_INCLUDE });
      }
      return patched;
    });

    if (data.active === false || data.role) {
      await this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return toDetail(updated);
  }

  async resetPassword(
    clinicId: string,
    id: string,
    newPassword?: string
  ): Promise<void> {
    const user = await this.prisma.user.findFirst({ where: { id, clinicId } });
    if (!user) throw new NotFoundException("Usuario no encontrado");

    const effectivePassword = newPassword && newPassword.length > 0 ? newPassword : user.documentNumber;
    const passwordHash = await argon2.hash(effectivePassword, { type: argon2.argon2id });
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true },
    });
    await this.prisma.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async assertNotLastAdmin(clinicId: string, excludeUserId: string): Promise<void> {
    const remainingAdmins = await this.prisma.user.count({
      where: {
        clinicId,
        active: true,
        role: { code: "ADMIN" },
        id: { not: excludeUserId },
      },
    });
    if (remainingAdmins === 0) {
      throw new ForbiddenException("No puedes dejar la clínica sin ADMIN activo");
    }
  }

  private async validateSpecialtyIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const unique = Array.from(new Set(ids));
    const rows = await this.prisma.specialty.findMany({
      where: { id: { in: unique }, active: true },
      select: { id: true },
    });
    if (rows.length !== unique.length) {
      throw new BadRequestException("Alguna especialidad enviada no es válida o está inactiva");
    }
    return unique;
  }
}

function normalizeEmail(email: string | null | undefined): string | null {
  if (email === undefined) return null;
  if (email === null) return null;
  const trimmed = email.trim();
  return trimmed.length === 0 ? null : trimmed.toLowerCase();
}

function normalizeName(name: string): string {
  return name.trim().toUpperCase();
}

function normalizeOptionalName(name: string | null | undefined): string | null {
  if (name === undefined || name === null) return null;
  const trimmed = name.trim().toUpperCase();
  return trimmed.length === 0 ? null : trimmed;
}

function toSummary(user: UserWithRelations): UserSummaryDto {
  return {
    id: user.id,
    firstName: user.firstName,
    lastNamePaternal: user.lastNamePaternal,
    lastNameMaternal: user.lastNameMaternal,
    documentType: { code: user.documentType.code, name: user.documentType.name },
    documentNumber: user.documentNumber,
    email: user.email,
    role: { code: user.role.code, name: user.role.name },
    branch: user.branch ? { id: user.branch.id, name: user.branch.name } : null,
    specialties: user.specialties.map((us) => ({
      id: us.specialty.id,
      code: us.specialty.code,
      name: us.specialty.name,
    })),
    active: user.active,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt.toISOString(),
  };
}

function toDetail(user: UserWithRelations): UserDetailDto {
  return {
    ...toSummary(user),
    clinic: { id: user.clinic.id, name: user.clinic.name },
  };
}
