import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import type { SpecialtyDto } from "@muelitas/shared-types";
import { SpecialtiesService } from "./specialties.service";
import { CreateSpecialtyDto, UpdateSpecialtyDto } from "./dto/specialty.dto";
import { Roles } from "../common/decorators/roles.decorator";

@Roles("ADMIN")
@Controller("specialties")
export class SpecialtiesController {
  constructor(private readonly service: SpecialtiesService) {}

  @Get()
  list(): Promise<SpecialtyDto[]> {
    return this.service.list();
  }

  @Get(":id")
  detail(@Param("id") id: string): Promise<SpecialtyDto> {
    return this.service.detail(id);
  }

  @Post()
  create(@Body() dto: CreateSpecialtyDto): Promise<SpecialtyDto> {
    return this.service.create(dto);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateSpecialtyDto
  ): Promise<SpecialtyDto> {
    return this.service.update(id, dto);
  }
}
