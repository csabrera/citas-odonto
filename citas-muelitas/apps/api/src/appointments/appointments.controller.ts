import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type {
  AppointmentDetailDto,
  AppointmentSummaryDto,
} from "@muelitas/shared-types";
import { AppointmentsService } from "./appointments.service";
import {
  ChangeAppointmentStatusDto,
  CreateAppointmentDto,
  UpdateAppointmentDto,
} from "./dto/appointment.dto";
import { ListAppointmentsQueryDto } from "./dto/list-appointments.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("appointments")
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAppointmentsQueryDto
  ): Promise<AppointmentSummaryDto[]> {
    return this.appointmentsService.list(user.clinicId, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<AppointmentDetailDto> {
    return this.appointmentsService.detail(user.clinicId, id);
  }

  @Roles("ADMIN", "RECEPCION", "ASISTENTE")
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAppointmentDto
  ): Promise<AppointmentDetailDto> {
    return this.appointmentsService.create(user.clinicId, dto, user.sub);
  }

  @Roles("ADMIN", "RECEPCION", "ASISTENTE")
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateAppointmentDto
  ): Promise<AppointmentDetailDto> {
    return this.appointmentsService.update(user.clinicId, id, dto);
  }

  @Roles("ADMIN", "RECEPCION", "ASISTENTE", "DENTISTA")
  @Patch(":id/status")
  changeStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ChangeAppointmentStatusDto
  ): Promise<AppointmentDetailDto> {
    return this.appointmentsService.changeStatus(user.clinicId, id, dto, {
      sub: user.sub,
      roleCode: user.roleCode,
    });
  }
}
