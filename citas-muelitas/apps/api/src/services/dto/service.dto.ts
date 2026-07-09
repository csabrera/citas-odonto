import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateServiceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  categoryId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(600)
  estimatedDurationMinutes!: number;

  @IsNumberString({ no_symbols: false }, { message: "Precio inválido" })
  basePrice!: string;
}

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  categoryId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(600)
  estimatedDurationMinutes?: number;

  @IsOptional()
  @IsNumberString({ no_symbols: false })
  basePrice?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
