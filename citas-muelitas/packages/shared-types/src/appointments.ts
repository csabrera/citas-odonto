export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: "Reservada",
  CONFIRMED: "Confirmada",
  IN_PROGRESS: "En atención",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No asistió",
};

export const APPOINTMENT_ACTIVE_STATUSES: AppointmentStatus[] = [
  "SCHEDULED",
  "CONFIRMED",
  "IN_PROGRESS",
];

export const APPOINTMENT_FINAL_STATUSES: AppointmentStatus[] = [
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

export const APPOINTMENT_STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function canTransition(
  from: AppointmentStatus,
  to: AppointmentStatus
): boolean {
  return APPOINTMENT_STATUS_TRANSITIONS[from].includes(to);
}

export function isActiveStatus(status: AppointmentStatus): boolean {
  return APPOINTMENT_ACTIVE_STATUSES.includes(status);
}

export interface AppointmentSummaryDto {
  id: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  patient: {
    id: string;
    firstName: string;
    lastNamePaternal: string;
    lastNameMaternal: string | null;
    phone: string | null;
  };
  dentist: {
    id: string;
    firstName: string;
    lastNamePaternal: string;
  };
  service: { id: string; name: string } | null;
  branch: { id: string; name: string };
}

export interface AppointmentDetailDto extends AppointmentSummaryDto {
  notes: string | null;
  cancelReason: string | null;
  createdBy: { id: string; firstName: string; lastNamePaternal: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentRequest {
  patientId: string;
  dentistId: string;
  branchId: string;
  serviceId?: string | null;
  startsAt: string;
  durationMinutes: number;
  notes?: string | null;
}

export interface UpdateAppointmentRequest {
  patientId?: string;
  dentistId?: string;
  branchId?: string;
  serviceId?: string | null;
  startsAt?: string;
  durationMinutes?: number;
  notes?: string | null;
}

export interface ChangeAppointmentStatusRequest {
  status: AppointmentStatus;
  cancelReason?: string | null;
}

export interface AppointmentsListQuery {
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  dentistId?: string;
  branchId?: string;
  patientId?: string;
  status?: AppointmentStatus;
}
