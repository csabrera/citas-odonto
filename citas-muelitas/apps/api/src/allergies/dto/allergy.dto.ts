import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

const SEVERITY = ["LEVE", "MODERADA", "SEVERA"] as const;

export class CreateAllergyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  substance!: string;

  @IsString()
  @IsIn(SEVERITY as unknown as string[])
  severity!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reaction?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

export class UpdateAllergyDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  substance?: string;

  @IsOptional()
  @IsString()
  @IsIn(SEVERITY as unknown as string[])
  severity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reaction?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
