import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { PatientDetailDto, PatientSummaryDto } from "@muelitas/shared-types";
import { PatientsService } from "./patients.service";
import { CreatePatientDto } from "./dto/create-patient.dto";
import { UpdatePatientDto } from "./dto/update-patient.dto";
import { ListPatientsQueryDto } from "./dto/list-patients.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("patients")
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPatientsQueryDto
  ): Promise<PatientSummaryDto[]> {
    return this.patientsService.list(user.clinicId, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<PatientDetailDto> {
    return this.patientsService.detail(user.clinicId, id);
  }

  @Roles("ADMIN")
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePatientDto
  ): Promise<PatientDetailDto> {
    return this.patientsService.create(user.clinicId, dto, user.sub);
  }

  @Roles("ADMIN")
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdatePatientDto
  ): Promise<PatientDetailDto> {
    return this.patientsService.update(user.clinicId, id, dto);
  }
}
