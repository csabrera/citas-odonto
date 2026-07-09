import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { SpecialtyDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { CreateSpecialtyDto, UpdateSpecialtyDto } from "./dto/specialty.dto";

@Injectable()
export class SpecialtiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(activeOnly = false): Promise<SpecialtyDto[]> {
    const rows = await this.prisma.specialty.findMany({
      where: activeOnly ? { active: true } : undefined,
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });
    return rows.map(toDto);
  }

  async detail(id: string): Promise<SpecialtyDto> {
    const s = await this.prisma.specialty.findUnique({ where: { id } });
    if (!s) throw new NotFoundException("Especialidad no encontrada");
    return toDto(s);
  }

  async create(dto: CreateSpecialtyDto): Promise<SpecialtyDto> {
    const code = dto.code.trim().toUpperCase();
    const dup = await this.prisma.specialty.findUnique({ where: { code } });
    if (dup) throw new ConflictException("Ya existe una especialidad con ese código");
    const created = await this.prisma.specialty.create({
      data: {
        code,
        name: dto.name.trim(),
        description: normalizeOptional(dto.description),
      },
    });
    return toDto(created);
  }

  async update(id: string, dto: UpdateSpecialtyDto): Promise<SpecialtyDto> {
    const existing = await this.prisma.specialty.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Especialidad no encontrada");
    const data: Prisma.SpecialtyUpdateInput = {};
    if (dto.code !== undefined) {
      const code = dto.code.trim().toUpperCase();
      if (code !== existing.code) {
        const dup = await this.prisma.specialty.findUnique({ where: { code } });
        if (dup) throw new ConflictException("Otra especialidad ya usa ese código");
        data.code = code;
      }
    }
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.description !== undefined) data.description = normalizeOptional(dto.description);
    if (dto.active !== undefined) data.active = dto.active;
    const updated = await this.prisma.specialty.update({ where: { id }, data });
    return toDto(updated);
  }
}

function normalizeOptional(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const t = value.trim();
  return t.length === 0 ? null : t;
}

function toDto(s: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
}): SpecialtyDto {
  return { id: s.id, code: s.code, name: s.name, description: s.description, active: s.active };
}
