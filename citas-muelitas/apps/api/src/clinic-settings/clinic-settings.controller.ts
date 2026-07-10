import { Body, Controller, Get, Patch } from "@nestjs/common";
import type { ClinicSettingsDto } from "@muelitas/shared-types";
import { ClinicSettingsService } from "./clinic-settings.service";
import { UpdateClinicSettingsDto } from "./dto/clinic-settings.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller()
export class ClinicSettingsController {
  constructor(private readonly service: ClinicSettingsService) {}

  @Get("clinic-settings")
  get(@CurrentUser() user: AuthenticatedUser): Promise<ClinicSettingsDto> {
    return this.service.get(user.clinicId);
  }

  @Roles("ADMIN")
  @Patch("clinic-settings")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateClinicSettingsDto
  ): Promise<ClinicSettingsDto> {
    return this.service.update(user.clinicId, dto);
  }

  /**
   * Endpoint público: solo displayName + colores. Se usa en el login para
   * mostrar el wordmark configurado antes de autenticar.
   */
  @Public()
  @Get("public/branding")
  publicBranding(): Promise<ClinicSettingsDto> {
    return this.service.getFirstClinicBranding();
  }
}
