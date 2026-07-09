import { Type } from "class-transformer";
import {
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

const STATUS_VALUES = [
  "SCHEDULED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

export type AppointmentStatusValue = (typeof STATUS_VALUES)[number];

export class CreateAppointmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  patientId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  dentistId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  branchId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  serviceId?: string | null;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(600)
  durationMinutes!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class UpdateAppointmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  patientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dentistId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  serviceId?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(600)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class ChangeAppointmentStatusDto {
  @IsString()
  @IsIn(STATUS_VALUES as unknown as string[])
  status!: AppointmentStatusValue;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  cancelReason?: string | null;
}
