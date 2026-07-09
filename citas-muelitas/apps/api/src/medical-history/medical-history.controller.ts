import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import type { MedicalHistoryEntryDto } from "@muelitas/shared-types";
import { MedicalHistoryService } from "./medical-history.service";
import {
  CreateMedicalHistoryEntryDto,
  VoidMedicalHistoryEntryDto,
} from "./dto/medical-history.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller()
export class MedicalHistoryController {
  constructor(private readonly service: MedicalHistoryService) {}

  @Get("patients/:patientId/medical-history")
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("patientId") patientId: string
  ): Promise<MedicalHistoryEntryDto[]> {
    return this.service.list(user.clinicId, patientId);
  }

  @Roles("ADMIN", "DENTISTA")
  @Post("patients/:patientId/medical-history")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("patientId") patientId: string,
    @Body() dto: CreateMedicalHistoryEntryDto
  ): Promise<MedicalHistoryEntryDto> {
    return this.service.create(user.clinicId, patientId, dto, user.sub);
  }

  @Roles("ADMIN")
  @Patch("medical-history/:id/void")
  voidEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: VoidMedicalHistoryEntryDto
  ): Promise<MedicalHistoryEntryDto> {
    return this.service.voidEntry(user.clinicId, id, dto, user.sub);
  }
}
