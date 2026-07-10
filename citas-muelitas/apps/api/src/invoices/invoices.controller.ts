import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import type {
  DocumentType,
  InvoiceDetailDto,
  InvoiceStatus,
  InvoiceSummaryDto,
  PaymentMethodDto,
} from "@muelitas/shared-types";
import { InvoicesService } from "./invoices.service";
import {
  CreateInvoiceDto,
  CreatePaymentDto,
  VoidInvoiceDto,
  VoidPaymentDto,
} from "./dto/invoice.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller()
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Get("catalogs/payment-methods")
  listPaymentMethods(): Promise<PaymentMethodDto[]> {
    return this.service.listPaymentMethods();
  }

  @Get("invoices")
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query("date") date?: string,
    @Query("status") status?: InvoiceStatus,
    @Query("documentType") documentType?: DocumentType,
    @Query("patientId") patientId?: string,
    @Query("encounterId") encounterId?: string
  ): Promise<InvoiceSummaryDto[]> {
    return this.service.list(user.clinicId, {
      date,
      status,
      documentType,
      patientId,
      encounterId,
    });
  }

  @Get("invoices/:id")
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ): Promise<InvoiceDetailDto> {
    return this.service.detail(user.clinicId, id);
  }

  @Roles("ADMIN", "RECEPCION")
  @Post("encounters/:id/invoice")
  createFromEncounter(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: CreateInvoiceDto
  ): Promise<InvoiceDetailDto> {
    return this.service.createFromEncounter(user.clinicId, id, dto, user.sub);
  }

  @Roles("ADMIN")
  @Post("invoices/:id/void")
  voidInvoice(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: VoidInvoiceDto
  ): Promise<InvoiceDetailDto> {
    return this.service.voidInvoice(user.clinicId, id, dto, user.sub);
  }

  @Roles("ADMIN", "RECEPCION")
  @Post("invoices/:id/payments")
  addPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: CreatePaymentDto
  ): Promise<InvoiceDetailDto> {
    return this.service.addPayment(user.clinicId, id, dto, user.sub);
  }

  @Roles("ADMIN")
  @Post("invoices/:id/payments/:paymentId/void")
  voidPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Param("paymentId") paymentId: string,
    @Body() dto: VoidPaymentDto
  ): Promise<InvoiceDetailDto> {
    return this.service.voidPayment(user.clinicId, id, paymentId, dto, user.sub);
  }
}
