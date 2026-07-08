import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  newPassword?: string;
}
