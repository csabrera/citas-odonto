import { IsIn, IsOptional, IsString, Matches, MaxLength } from "class-validator";

const STATUS_VALUES = [
  "SCHEDULED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

const YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

export class ListAppointmentsQueryDto {
  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_DD, { message: "Formato esperado: YYYY-MM-DD" })
  date?: string;

  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_DD, { message: "Formato esperado: YYYY-MM-DD" })
  dateFrom?: string;

  @IsOptional()
  @IsString()
  @Matches(YYYY_MM_DD, { message: "Formato esperado: YYYY-MM-DD" })
  dateTo?: string;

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
  patientId?: string;

  @IsOptional()
  @IsString()
  @IsIn(STATUS_VALUES as unknown as string[])
  status?: string;
}
