import { Injectable, NotFoundException } from "@nestjs/common";
import {
  DEFAULT_BRAND_HEX,
  DEFAULT_DISPLAY_NAME,
  DEFAULT_PRIMARY_HEX,
  type ClinicSettingsDto,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { UpdateClinicSettingsDto } from "./dto/clinic-settings.dto";

@Injectable()
export class ClinicSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(clinicId: string): Promise<ClinicSettingsDto> {
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId } });
    if (!clinic) throw new NotFoundException("Clínica no encontrada");
    return toDto(clinic);
  }

  /**
   * Single-tenant helper: devuelve la primera clínica registrada.
   * Sirve para renderizar la marca en el login sin autenticación.
   */
  async getFirstClinicBranding(): Promise<ClinicSettingsDto> {
    const clinic = await this.prisma.clinic.findFirst({ orderBy: { createdAt: "asc" } });
    if (!clinic) {
      return {
        id: "",
        name: "muelitas",
        displayName: "muelitas",
        primaryColor: "#3C50E0",
        brandColor: "#C58B34",
        isCustomized: { displayName: false, primaryColor: false, brandColor: false },
      };
    }
    return toDto(clinic);
  }

  async update(clinicId: string, dto: UpdateClinicSettingsDto): Promise<ClinicSettingsDto> {
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId } });
    if (!clinic) throw new NotFoundException("Clínica no encontrada");

    const updated = await this.prisma.clinic.update({
      where: { id: clinicId },
      data: {
        displayName:
          dto.displayName === undefined
            ? undefined
            : dto.displayName === null || dto.displayName === ""
              ? null
              : dto.displayName.trim(),
        primaryColor:
          dto.primaryColor === undefined ? undefined : dto.primaryColor ?? null,
        brandColor:
          dto.brandColor === undefined ? undefined : dto.brandColor ?? null,
      },
    });
    return toDto(updated);
  }
}

function toDto(c: {
  id: string;
  name: string;
  displayName: string | null;
  primaryColor: string | null;
  brandColor: string | null;
}): ClinicSettingsDto {
  return {
    id: c.id,
    name: c.name,
    displayName: c.displayName ?? c.name ?? DEFAULT_DISPLAY_NAME,
    primaryColor: c.primaryColor ?? DEFAULT_PRIMARY_HEX,
    brandColor: c.brandColor ?? DEFAULT_BRAND_HEX,
    isCustomized: {
      displayName: c.displayName !== null,
      primaryColor: c.primaryColor !== null,
      brandColor: c.brandColor !== null,
    },
  };
}
