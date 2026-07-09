import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import type { ServiceCategoryDto } from "@muelitas/shared-types";
import { ServiceCategoriesService } from "./service-categories.service";
import {
  CreateServiceCategoryDto,
  UpdateServiceCategoryDto,
} from "./dto/service-category.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("service-categories")
export class ServiceCategoriesController {
  constructor(private readonly service: ServiceCategoriesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<ServiceCategoryDto[]> {
    return this.service.list(user.clinicId);
  }

  @Roles("ADMIN")
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateServiceCategoryDto
  ): Promise<ServiceCategoryDto> {
    return this.service.create(user.clinicId, dto);
  }

  @Roles("ADMIN")
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateServiceCategoryDto
  ): Promise<ServiceCategoryDto> {
    return this.service.update(user.clinicId, id, dto);
  }
}
