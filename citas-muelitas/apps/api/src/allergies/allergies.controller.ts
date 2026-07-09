import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import type { AllergyDto } from "@muelitas/shared-types";
import { AllergiesService } from "./allergies.service";
import { CreateAllergyDto, UpdateAllergyDto } from "./dto/allergy.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller()
export class AllergiesController {
  constructor(private readonly service: AllergiesService) {}

  @Get("patients/:patientId/allergies")
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("patientId") patientId: string
  ): Promise<AllergyDto[]> {
    return this.service.list(user.clinicId, patientId);
  }

  @Roles("ADMIN", "DENTISTA")
  @Post("patients/:patientId/allergies")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("patientId") patientId: string,
    @Body() dto: CreateAllergyDto
  ): Promise<AllergyDto> {
    return this.service.create(user.clinicId, patientId, dto, user.sub);
  }

  @Roles("ADMIN", "DENTISTA")
  @Patch("allergies/:id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateAllergyDto
  ): Promise<AllergyDto> {
    return this.service.update(user.clinicId, id, dto);
  }
}
