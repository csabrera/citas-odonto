import {
  IsIn,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

const TYPES = [
  "ANAMNESIS",
  "ANTECEDENTE_FAMILIAR",
  "CONDICION_CRONICA",
  "MEDICACION_ACTUAL",
  "ANTECEDENTE_QUIRURGICO",
  "ANTECEDENTE_ODONTOLOGICO",
  "OBSERVACION",
  "EXAMEN",
] as const;

export class CreateMedicalHistoryEntryDto {
  @IsString()
  @IsIn(TYPES as unknown as string[])
  type!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  description!: string;
}

export class VoidMedicalHistoryEntryDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  voidReason!: string;
}
