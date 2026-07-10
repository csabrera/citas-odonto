import { Controller, Get, Query } from "@nestjs/common";
import type {
  PaymentMethodDistributionDto,
  ReportSummaryDto,
  RevenueGroupBy,
  RevenueSeriesDto,
  TopDentistsResponse,
  TopServicesResponse,
} from "@muelitas/shared-types";
import { ReportsService } from "./reports.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Roles("ADMIN", "CONTABILIDAD")
@Controller("reports")
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get("summary")
  summary(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string
  ): Promise<ReportSummaryDto> {
    return this.service.summary(user.clinicId, { from, to });
  }

  @Get("revenue")
  revenue(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("groupBy") groupBy: RevenueGroupBy = "day"
  ): Promise<RevenueSeriesDto> {
    const gb: RevenueGroupBy = groupBy === "month" ? "month" : "day";
    return this.service.revenue(user.clinicId, { from, to }, gb);
  }

  @Get("payment-methods")
  paymentMethods(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string
  ): Promise<PaymentMethodDistributionDto> {
    return this.service.paymentMethods(user.clinicId, { from, to });
  }

  @Get("top-services")
  topServices(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("limit") limit?: string
  ): Promise<TopServicesResponse> {
    return this.service.topServices(
      user.clinicId,
      { from, to },
      limit ? Number(limit) : 10
    );
  }

  @Get("top-dentists")
  topDentists(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("limit") limit?: string
  ): Promise<TopDentistsResponse> {
    return this.service.topDentists(
      user.clinicId,
      { from, to },
      limit ? Number(limit) : 10
    );
  }
}
