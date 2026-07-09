import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { ServiceDetailDto, ServiceSummaryDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreateServiceDto, UpdateServiceDto } from "./dto/service.dto";
import { ListServicesQueryDto } from "./dto/list-services.dto";

const SERVICE_INCLUDE = {
  category: true,
} as const;

type ServiceWithRelations = Prisma.ServiceGetPayload<{ include: typeof SERVICE_INCLUDE }>;

const SERVICE_CODE_PREFIX = "SRV-";
const SERVICE_CODE_PATTERN = /^SRV-(\d+)$/;
const MAX_CODE_RETRIES = 5;

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(clinicId: string, query: ListServicesQueryDto): Promise<ServiceSummaryDto[]> {
    const where: Prisma.ServiceWhereInput = { clinicId };
    if (query.active !== undefined) where.active = query.active;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: "insensitive" } },
        { code: { contains: s, mode: "insensitive" } },
        { description: { contains: s, mode: "insensitive" } },
      ];
    }
    const rows = await this.prisma.service.findMany({
      where,
      include: SERVICE_INCLUDE,
      orderBy: [{ active: "desc" }, { category: { name: "asc" } }, { name: "asc" }],
    });
    return rows.map(toSummary);
  }

  async detail(clinicId: string, id: string): Promise<ServiceDetailDto> {
    const service = await this.prisma.service.findFirst({
      where: { id, clinicId },
      include: SERVICE_INCLUDE,
    });
    if (!service) throw new NotFoundException("Servicio no encontrado");
    return toDetail(service);
  }

  async create(clinicId: string, dto: CreateServiceDto): Promise<ServiceDetailDto> {
    const category = await this.prisma.serviceCategory.findFirst({
      where: { id: dto.categoryId, clinicId, active: true },
    });
    if (!category) throw new BadRequestException("Categoría inválida");

    const basePrice = parsePrice(dto.basePrice);
    const name = dto.name.trim();
    const description = normalizeOptional(dto.description);

    for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
      const code = await this.nextCode(clinicId, attempt);
      try {
        const created = await this.prisma.service.create({
          data: {
            clinicId,
            categoryId: category.id,
            code,
            name,
            description,
            estimatedDurationMinutes: dto.estimatedDurationMinutes,
            basePrice,
          },
          include: SERVICE_INCLUDE,
        });
        return toDetail(created);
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
    dto: UpdateServiceDto
  ): Promise<ServiceDetailDto> {
    const existing = await this.prisma.service.findFirst({
      where: { id, clinicId },
      include: SERVICE_INCLUDE,
    });
    if (!existing) throw new NotFoundException("Servicio no encontrado");

    const data: Prisma.ServiceUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.description !== undefined) data.description = normalizeOptional(dto.description);
    if (dto.categoryId !== undefined) {
      const cat = await this.prisma.serviceCategory.findFirst({
        where: { id: dto.categoryId, clinicId, active: true },
      });
      if (!cat) throw new BadRequestException("Categoría inválida");
      data.category = { connect: { id: cat.id } };
    }
    if (dto.estimatedDurationMinutes !== undefined) {
      data.estimatedDurationMinutes = dto.estimatedDurationMinutes;
    }
    if (dto.basePrice !== undefined) data.basePrice = parsePrice(dto.basePrice);
    if (dto.active !== undefined) data.active = dto.active;

    const updated = await this.prisma.service.update({
      where: { id },
      data,
      include: SERVICE_INCLUDE,
    });
    return toDetail(updated);
  }

  private async nextCode(clinicId: string, offset: number): Promise<string> {
    const rows = await this.prisma.service.findMany({
      where: { clinicId, code: { startsWith: SERVICE_CODE_PREFIX } },
      select: { code: true },
    });
    let max = 0;
    for (const row of rows) {
      const match = SERVICE_CODE_PATTERN.exec(row.code);
      if (match) {
        const value = Number(match[1]);
        if (value > max) max = value;
      }
    }
    const next = max + 1 + offset;
    return `${SERVICE_CODE_PREFIX}${String(next).padStart(4, "0")}`;
  }
}

function normalizeOptional(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function parsePrice(raw: string): Prisma.Decimal {
  const normalized = raw.trim();
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 999_999.99) {
    throw new BadRequestException("Precio inválido (0 – 999,999.99)");
  }
  return new Prisma.Decimal(num.toFixed(2));
}

function isUniqueConflict(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

function toSummary(service: ServiceWithRelations): ServiceSummaryDto {
  return {
    id: service.id,
    code: service.code,
    name: service.name,
    description: service.description,
    category: {
      id: service.category.id,
      code: service.category.code,
      name: service.category.name,
    },
    estimatedDurationMinutes: service.estimatedDurationMinutes,
    basePrice: service.basePrice.toFixed(2),
    active: service.active,
  };
}

function toDetail(service: ServiceWithRelations): ServiceDetailDto {
  return {
    ...toSummary(service),
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
  };
}
