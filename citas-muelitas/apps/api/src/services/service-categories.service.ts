import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { ServiceCategoryDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateServiceCategoryDto,
  UpdateServiceCategoryDto,
} from "./dto/service-category.dto";

const CATEGORY_CODE_PREFIX = "CAT-";
const CATEGORY_CODE_PATTERN = /^CAT-(\d+)$/;
const MAX_CODE_RETRIES = 5;

@Injectable()
export class ServiceCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string): Promise<ServiceCategoryDto[]> {
    const rows = await this.prisma.serviceCategory.findMany({
      where: { clinicId },
      include: { _count: { select: { services: true } } },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });
    return rows.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      active: c.active,
      serviceCount: c._count.services,
    }));
  }

  async create(
    clinicId: string,
    dto: CreateServiceCategoryDto
  ): Promise<ServiceCategoryDto> {
    for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
      const code = await this.nextCode(clinicId, attempt);
      try {
        const created = await this.prisma.serviceCategory.create({
          data: { clinicId, code, name: dto.name.trim() },
        });
        return {
          id: created.id,
          code: created.code,
          name: created.name,
          active: created.active,
        };
      } catch (err) {
        if (isUniqueConflict(err)) continue;
        throw err;
      }
    }
    throw new BadRequestException("No se pudo generar un código único; reintenta.");
  }

  async update(
    clinicId: string,
    id: string,
    dto: UpdateServiceCategoryDto
  ): Promise<ServiceCategoryDto> {
    const existing = await this.prisma.serviceCategory.findFirst({
      where: { id, clinicId },
    });
    if (!existing) throw new NotFoundException("Categoría no encontrada");

    const data: Prisma.ServiceCategoryUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.active !== undefined) {
      if (dto.active === false) {
        const activeServices = await this.prisma.service.count({
          where: { categoryId: id, active: true },
        });
        if (activeServices > 0) {
          throw new BadRequestException(
            "No puedes desactivar la categoría: hay servicios activos usándola"
          );
        }
      }
      data.active = dto.active;
    }

    const updated = await this.prisma.serviceCategory.update({ where: { id }, data });
    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      active: updated.active,
    };
  }

  private async nextCode(clinicId: string, offset: number): Promise<string> {
    const rows = await this.prisma.serviceCategory.findMany({
      where: { clinicId, code: { startsWith: CATEGORY_CODE_PREFIX } },
      select: { code: true },
    });
    let max = 0;
    for (const row of rows) {
      const match = CATEGORY_CODE_PATTERN.exec(row.code);
      if (match) {
        const value = Number(match[1]);
        if (value > max) max = value;
      }
    }
    const next = max + 1 + offset;
    return `${CATEGORY_CODE_PREFIX}${String(next).padStart(2, "0")}`;
  }
}

function isUniqueConflict(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}
