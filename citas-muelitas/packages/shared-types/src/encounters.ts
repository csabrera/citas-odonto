export type EncounterStatus =
  | "RECEPCIONADO"
  | "EN_TRIAJE"
  | "EN_ATENCION"
  | "FINALIZADO"
  | "CANCELADO";

export const ENCOUNTER_STATUS_LABELS: Record<EncounterStatus, string> = {
  RECEPCIONADO: "Recepcionado",
  EN_TRIAJE: "En triaje",
  EN_ATENCION: "En atención",
  FINALIZADO: "Finalizado",
  CANCELADO: "Cancelado",
};

export const ENCOUNTER_STATUS_ORDER: EncounterStatus[] = [
  "RECEPCIONADO",
  "EN_TRIAJE",
  "EN_ATENCION",
  "FINALIZADO",
];

const VALID_TRANSITIONS: Record<EncounterStatus, EncounterStatus[]> = {
  RECEPCIONADO: ["EN_TRIAJE", "EN_ATENCION", "CANCELADO"],
  EN_TRIAJE: ["EN_ATENCION", "CANCELADO"],
  EN_ATENCION: ["FINALIZADO", "CANCELADO"],
  FINALIZADO: [],
  CANCELADO: [],
};

export function canEncounterTransition(from: EncounterStatus, to: EncounterStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export function validNextEncounterStatuses(from: EncounterStatus): EncounterStatus[] {
  return VALID_TRANSITIONS[from];
}

export interface EncounterServiceDto {
  id: string;
  service: { id: string; code: string; name: string };
  quantity: number;
  unitPrice: string;
  subtotal: string;
  notes: string | null;
  createdAt: string;
}

export interface EncounterSummaryDto {
  id: string;
  status: EncounterStatus;
  checkedInAt: string;
  patient: {
    id: string;
    firstName: string;
    lastNamePaternal: string;
    lastNameMaternal: string | null;
    documentNumber: string;
    phone: string | null;
  };
  dentist: { id: string; firstName: string; lastNamePaternal: string };
  branch: { id: string; name: string };
  appointmentId: string | null;
  totalAmount: string;
  serviceCount: number;
  chiefComplaint: string | null;
  hasInvoice: boolean;
  invoiceId: string | null;
}

export interface EncounterDetailDto extends EncounterSummaryDto {
  notes: string | null;
  triagedAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  services: EncounterServiceDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateEncounterRequest {
  patientId: string;
  dentistId: string;
  branchId: string;
  appointmentId?: string | null;
  chiefComplaint?: string | null;
}

export interface UpdateEncounterRequest {
  chiefComplaint?: string | null;
  notes?: string | null;
}

export interface TransitionEncounterRequest {
  status: EncounterStatus;
  cancelReason?: string | null;
}

export interface AddEncounterServiceRequest {
  serviceId: string;
  quantity?: number;
  unitPrice?: string;
  notes?: string | null;
}
