export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

export const WEEKDAY_SHORT_LABELS: Record<Weekday, string> = {
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
  7: "Dom",
};

export interface DentistScheduleDto {
  id: string;
  dentistId: string;
  branch: { id: string; name: string };
  weekday: Weekday;
  startTime: string;
  endTime: string;
  active: boolean;
  createdAt: string;
}

export interface CreateDentistScheduleRequest {
  branchId: string;
  weekday: Weekday;
  startTime: string;
  endTime: string;
}

export interface UpdateDentistScheduleRequest {
  branchId?: string;
  weekday?: Weekday;
  startTime?: string;
  endTime?: string;
  active?: boolean;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(v: string): boolean {
  return TIME_PATTERN.test(v);
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function timeRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const a1 = timeToMinutes(aStart);
  const a2 = timeToMinutes(aEnd);
  const b1 = timeToMinutes(bStart);
  const b2 = timeToMinutes(bEnd);
  return a1 < b2 && a2 > b1;
}

export function localWeekdayFromDate(d: Date): Weekday {
  const js = d.getDay(); // 0=Sunday..6=Saturday
  return (js === 0 ? 7 : js) as Weekday;
}
