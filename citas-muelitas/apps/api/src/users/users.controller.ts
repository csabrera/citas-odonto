import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { UserDetailDto, UserSummaryDto } from "@muelitas/shared-types";
import { UsersService } from "./users.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { ListUsersQueryDto } from "./dto/list-users.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Roles("ADMIN")
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListUsersQueryDto
  ): Promise<UserSummaryDto[]> {
    return this.usersService.list(user.clinicId, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<UserDetailDto> {
    return this.usersService.detail(user.clinicId, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateUserDto
  ): Promise<UserDetailDto> {
    return this.usersService.create(user.clinicId, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserDto
  ): Promise<UserDetailDto> {
    return this.usersService.update(user.clinicId, id, dto, user.sub);
  }

  @Patch(":id/password")
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ResetPasswordDto
  ): Promise<void> {
    await this.usersService.resetPassword(user.clinicId, id, dto.newPassword);
  }
}
