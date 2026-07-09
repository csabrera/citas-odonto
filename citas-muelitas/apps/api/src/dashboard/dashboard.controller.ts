import { Controller, Get } from "@nestjs/common";
import type { DashboardKpisDto } from "@muelitas/shared-types";
import { DashboardService } from "./dashboard.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get("kpis")
  kpis(@CurrentUser() user: AuthenticatedUser): Promise<DashboardKpisDto> {
    return this.dashboardService.kpis(user.clinicId);
  }
}
