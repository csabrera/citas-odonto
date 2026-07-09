import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateUserDto {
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
  @IsEmail()
  @MaxLength(120)
  email?: string | null;

  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Z0-9_-]+$/)
  roleCode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  specialtyIds?: string[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
