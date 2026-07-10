import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

const DOCUMENT_TYPES = ["RECIBO", "BOLETA", "FACTURA"] as const;
const DISCOUNT_TYPES = ["FIXED", "PERCENT"] as const;

export class CreateInvoiceDto {
  @IsEnum(DOCUMENT_TYPES)
  documentType!: (typeof DOCUMENT_TYPES)[number];

  @IsOptional()
  @IsIn(DISCOUNT_TYPES)
  discountType?: (typeof DISCOUNT_TYPES)[number];

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: "discountValue inválido" })
  discountValue?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  discountReason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class VoidInvoiceDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  voidReason!: string;
}

export class CreatePaymentDto {
  @IsString()
  @MaxLength(40)
  paymentMethodId!: string;

  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: "amount inválido" })
  amount!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;
}

export class VoidPaymentDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  voidReason!: string;
}
