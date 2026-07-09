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
} from "@nestjs/common";
import type { DentistScheduleDto } from "@muelitas/shared-types";
import { SchedulesService } from "./schedules.service";
import {
  CreateDentistScheduleDto,
  UpdateDentistScheduleDto,
} from "./dto/schedule.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller()
export class SchedulesController {
  constructor(private readonly service: SchedulesService) {}

  @Get("users/:dentistId/schedules")
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("dentistId") dentistId: string
  ): Promise<DentistScheduleDto[]> {
    return this.service.listByDentist(user.clinicId, dentistId);
  }

  @Roles("ADMIN")
  @Post("users/:dentistId/schedules")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("dentistId") dentistId: string,
    @Body() dto: CreateDentistScheduleDto
  ): Promise<DentistScheduleDto> {
    return this.service.create(user.clinicId, dentistId, dto);
  }

  @Roles("ADMIN")
  @Patch("schedules/:id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateDentistScheduleDto
  ): Promise<DentistScheduleDto> {
    return this.service.update(user.clinicId, id, dto);
  }

  @Roles("ADMIN")
  @Delete("schedules/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<void> {
    await this.service.remove(user.clinicId, id);
  }
}
