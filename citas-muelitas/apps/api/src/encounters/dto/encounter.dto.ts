import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from "class-validator";

export type EncounterStatusEnum =
  | "RECEPCIONADO"
  | "EN_TRIAJE"
  | "EN_ATENCION"
  | "FINALIZADO"
  | "CANCELADO";

const ENCOUNTER_STATUSES: EncounterStatusEnum[] = [
  "RECEPCIONADO",
  "EN_TRIAJE",
  "EN_ATENCION",
  "FINALIZADO",
  "CANCELADO",
];

export class CreateEncounterDto {
  @IsString()
  @MaxLength(40)
  patientId!: string;

  @IsString()
  @MaxLength(40)
  dentistId!: string;

  @IsString()
  @MaxLength(40)
  branchId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  appointmentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  chiefComplaint?: string;
}

export class UpdateEncounterDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  chiefComplaint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

export class TransitionEncounterDto {
  @IsEnum(ENCOUNTER_STATUSES)
  status!: EncounterStatusEnum;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  cancelReason?: string;
}

export class AddEncounterServiceDto {
  @IsString()
  @MaxLength(40)
  serviceId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: "unitPrice inválido" })
  unitPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
