import { IsString, MinLength, MaxLength, Matches } from "class-validator";

export class LoginDto {
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Z0-9_-]+$/, { message: "documentTypeCode must be uppercase alphanumeric" })
  documentTypeCode!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9-]+$/)
  documentNumber!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password!: string;
}
