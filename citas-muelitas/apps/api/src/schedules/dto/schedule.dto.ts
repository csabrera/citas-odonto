import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateDentistScheduleDto {
  @IsString()
  @MaxLength(40)
  branchId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: number;

  @IsString()
  @Matches(TIME, { message: "Hora inválida (HH:MM)" })
  startTime!: string;

  @IsString()
  @Matches(TIME, { message: "Hora inválida (HH:MM)" })
  endTime!: string;
}

export class UpdateDentistScheduleDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  weekday?: number;

  @IsOptional()
  @IsString()
  @Matches(TIME)
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(TIME)
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
