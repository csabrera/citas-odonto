import { IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";

const HEX = /^#[0-9a-fA-F]{6}$/;

export class UpdateClinicSettingsDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "Nombre demasiado corto" })
  @MaxLength(60)
  displayName?: string | null;

  @IsOptional()
  @IsString()
  @Matches(HEX, { message: "Color primario debe ser #RRGGBB" })
  primaryColor?: string | null;

  @IsOptional()
  @IsString()
  @Matches(HEX, { message: "Color de acento debe ser #RRGGBB" })
  brandColor?: string | null;
}
