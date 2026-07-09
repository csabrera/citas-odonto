export type MedicalHistoryType =
  | "ANAMNESIS"
  | "ANTECEDENTE_FAMILIAR"
  | "CONDICION_CRONICA"
  | "MEDICACION_ACTUAL"
  | "ANTECEDENTE_QUIRURGICO"
  | "ANTECEDENTE_ODONTOLOGICO"
  | "OBSERVACION"
  | "EXAMEN";

export const MEDICAL_HISTORY_TYPE_LABELS: Record<MedicalHistoryType, string> = {
  ANAMNESIS: "Anamnesis",
  ANTECEDENTE_FAMILIAR: "Antecedente familiar",
  CONDICION_CRONICA: "Condición crónica",
  MEDICACION_ACTUAL: "Medicación actual",
  ANTECEDENTE_QUIRURGICO: "Antecedente quirúrgico",
  ANTECEDENTE_ODONTOLOGICO: "Antecedente odontológico",
  OBSERVACION: "Observación clínica",
  EXAMEN: "Examen complementario",
};

export interface MedicalHistoryEntryDto {
  id: string;
  type: MedicalHistoryType;
  title: string;
  description: string;
  authoredBy: { id: string; firstName: string; lastNamePaternal: string };
  authoredAt: string;
  voided: boolean;
  voidedAt: string | null;
  voidedBy: { id: string; firstName: string; lastNamePaternal: string } | null;
  voidReason: string | null;
}

export interface CreateMedicalHistoryEntryRequest {
  type: MedicalHistoryType;
  title: string;
  description: string;
}

export interface VoidMedicalHistoryEntryRequest {
  voidReason: string;
}

export type AllergySeverity = "LEVE" | "MODERADA" | "SEVERA";

export const ALLERGY_SEVERITY_LABELS: Record<AllergySeverity, string> = {
  LEVE: "Leve",
  MODERADA: "Moderada",
  SEVERA: "Severa",
};

export interface AllergyDto {
  id: string;
  substance: string;
  severity: AllergySeverity;
  reaction: string | null;
  notes: string | null;
  active: boolean;
  createdBy: { id: string; firstName: string; lastNamePaternal: string };
  createdAt: string;
  updatedAt: string;
}

export interface CreateAllergyRequest {
  substance: string;
  severity: AllergySeverity;
  reaction?: string | null;
  notes?: string | null;
}

export interface UpdateAllergyRequest {
  substance?: string;
  severity?: AllergySeverity;
  reaction?: string | null;
  notes?: string | null;
  active?: boolean;
}
