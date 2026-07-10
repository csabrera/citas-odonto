import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type {
  EncounterDetailDto,
  EncounterStatus,
  EncounterSummaryDto,
} from "@muelitas/shared-types";
import { EncountersService } from "./encounters.service";
import {
  AddEncounterServiceDto,
  CreateEncounterDto,
  TransitionEncounterDto,
  UpdateEncounterDto,
} from "./dto/encounter.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("encounters")
export class EncountersController {
  constructor(private readonly service: EncountersService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query("date") date?: string,
    @Query("status") status?: EncounterStatus,
    @Query("dentistId") dentistId?: string,
    @Query("branchId") branchId?: string,
    @Query("patientId") patientId?: string,
    @Query("hasInvoice") hasInvoice?: "true" | "false"
  ): Promise<EncounterSummaryDto[]> {
    return this.service.list(user.clinicId, {
      date,
      status,
      dentistId,
      branchId,
      patientId,
      hasInvoice,
    });
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<EncounterDetailDto> {
    return this.service.detail(user.clinicId, id);
  }

  @Roles("ADMIN", "RECEPCION", "ASISTENTE")
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEncounterDto
  ): Promise<EncounterDetailDto> {
    return this.service.create(user.clinicId, dto, user.sub);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateEncounterDto
  ): Promise<EncounterDetailDto> {
    return this.service.update(user.clinicId, id, dto, {
      sub: user.sub,
      roleCode: user.roleCode,
    });
  }

  @Patch(":id/status")
  transition(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: TransitionEncounterDto
  ): Promise<EncounterDetailDto> {
    return this.service.transition(user.clinicId, id, dto, {
      sub: user.sub,
      roleCode: user.roleCode,
    });
  }

  @Post(":id/services")
  addService(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: AddEncounterServiceDto
  ): Promise<EncounterDetailDto> {
    return this.service.addService(user.clinicId, id, dto, {
      sub: user.sub,
      roleCode: user.roleCode,
    });
  }

  @Delete(":id/services/:serviceRowId")
  @HttpCode(HttpStatus.OK)
  removeService(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Param("serviceRowId") serviceRowId: string
  ): Promise<EncounterDetailDto> {
    return this.service.removeService(user.clinicId, id, serviceRowId, {
      sub: user.sub,
      roleCode: user.roleCode,
    });
  }
}
