import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { ServiceDetailDto, ServiceSummaryDto } from "@muelitas/shared-types";
import { ServicesService } from "./services.service";
import { CreateServiceDto, UpdateServiceDto } from "./dto/service.dto";
import { ListServicesQueryDto } from "./dto/list-services.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("services")
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListServicesQueryDto
  ): Promise<ServiceSummaryDto[]> {
    return this.servicesService.list(user.clinicId, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<ServiceDetailDto> {
    return this.servicesService.detail(user.clinicId, id);
  }

  @Roles("ADMIN")
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateServiceDto
  ): Promise<ServiceDetailDto> {
    return this.servicesService.create(user.clinicId, dto);
  }

  @Roles("ADMIN")
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateServiceDto
  ): Promise<ServiceDetailDto> {
    return this.servicesService.update(user.clinicId, id, dto);
  }
}
