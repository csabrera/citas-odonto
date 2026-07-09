import { Type } from "class-transformer";
import {
  IsDate,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreatePatientDto {
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Z0-9_-]+$/)
  documentTypeCode!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(20)
  documentNumber!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  firstName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  lastNamePaternal!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastNameMaternal?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  birthDate?: Date | string | null;

  @IsOptional()
  @IsIn(["M", "F", "O"])
  gender?: "M" | "F" | "O" | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  emergencyContactName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  emergencyContactPhone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string | null;
}
