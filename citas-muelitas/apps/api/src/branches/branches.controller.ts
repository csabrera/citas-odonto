import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { BranchDetailDto, BranchSummaryDto } from "@muelitas/shared-types";
import { BranchesService } from "./branches.service";
import { CreateBranchDto, UpdateBranchDto } from "./dto/branch.dto";
import { ListBranchesQueryDto } from "./dto/list-branches.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Roles("ADMIN")
@Controller("branches")
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBranchesQueryDto
  ): Promise<BranchSummaryDto[]> {
    return this.branchesService.list(user.clinicId, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<BranchDetailDto> {
    return this.branchesService.detail(user.clinicId, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBranchDto
  ): Promise<BranchDetailDto> {
    return this.branchesService.create(user.clinicId, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateBranchDto
  ): Promise<BranchDetailDto> {
    return this.branchesService.update(user.clinicId, id, dto);
  }
}
