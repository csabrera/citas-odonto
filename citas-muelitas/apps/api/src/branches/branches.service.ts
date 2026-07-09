import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  BranchDetailDto,
  BranchSummaryDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreateBranchDto, UpdateBranchDto } from "./dto/branch.dto";
import { ListBranchesQueryDto } from "./dto/list-branches.dto";

const BRANCH_INCLUDE = {
  clinic: true,
  _count: { select: { users: { where: { active: true } } } },
} as const;

type BranchWithRelations = Prisma.BranchGetPayload<{ include: typeof BRANCH_INCLUDE }>;

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListBranchesQueryDto): Promise<BranchSummaryDto[]> {
    const where: Prisma.BranchWhereInput = { clinicId };
    if (query.active !== undefined) where.active = query.active;
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: "insensitive" } },
        { address: { contains: s, mode: "insensitive" } },
      ];
    }
    const rows = await this.prisma.branch.findMany({
      where,
      include: BRANCH_INCLUDE,
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });
    return rows.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<BranchDetailDto> {
    const branch = await this.prisma.branch.findFirst({
      where: { id, clinicId },
      include: BRANCH_INCLUDE,
    });
    if (!branch) throw new NotFoundException("Sede no encontrada");
    return toDetail(branch);
  }

  async create(clinicId: string, dto: CreateBranchDto): Promise<BranchDetailDto> {
    const name = normalizeName(dto.name);
    const dup = await this.prisma.branch.findFirst({ where: { clinicId, name } });
    if (dup) throw new ConflictException("Ya existe una sede con ese nombre");

    const created = await this.prisma.branch.create({
      data: {
        clinicId,
        name,
        address: normalizeOptional(dto.address),
        phone: normalizePhone(dto.phone),
      },
      include: BRANCH_INCLUDE,
    });
    return toDetail(created);
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateBranchDto
  ): Promise<BranchDetailDto> {
    const existing = await this.prisma.branch.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Sede no encontrada");

    const data: Prisma.BranchUpdateInput = {};
    if (dto.name !== undefined) {
      const name = normalizeName(dto.name);
      if (name !== existing.name) {
        const dup = await this.prisma.branch.findFirst({
          where: { clinicId, name, id: { not: id } },
        });
        if (dup) throw new ConflictException("Otra sede ya usa ese nombre");
        data.name = name;
      }
    }
    if (dto.address !== undefined) data.address = normalizeOptional(dto.address);
    if (dto.phone !== undefined) data.phone = normalizePhone(dto.phone);
    if (dto.active !== undefined) {
      if (dto.active === false) {
        const activeUsers = await this.prisma.user.count({
          where: { branchId: id, active: true },
        });
        if (activeUsers > 0) {
          throw new BadRequestException(
            "No puedes desactivar la sede: tiene usuarios activos asignados"
          );
        }
      }
      data.active = dto.active;
    }

    const updated = await this.prisma.branch.update({
      where: { id },
      data,
      include: BRANCH_INCLUDE,
    });
    return toDetail(updated);
  }
}

function normalizeName(value: string): string {
  return value.trim();
}

function normalizeOptional(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizePhone(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length === 0 ? null : digits;
}

function toSummary(branch: BranchWithRelations): BranchSummaryDto {
  return {
    id: branch.id,
    name: branch.name,
    address: branch.address,
    phone: branch.phone,
    active: branch.active,
    userCount: branch._count.users,
    createdAt: branch.createdAt.toISOString(),
  };
}

function toDetail(branch: BranchWithRelations): BranchDetailDto {
  return {
    ...toSummary(branch),
    clinic: { id: branch.clinic.id, name: branch.clinic.name },
    updatedAt: branch.updatedAt.toISOString(),
  };
}
