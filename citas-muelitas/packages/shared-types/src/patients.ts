export type PatientGender = "M" | "F" | "O";

export interface PatientSummaryDto {
  id: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal: string | null;
  documentType: { code: string; name: string };
  documentNumber: string;
  birthDate: string | null;
  gender: PatientGender | null;
  phone: string | null;
  branch: { id: string; name: string } | null;
  active: boolean;
  createdAt: string;
}

export interface PatientDetailDto extends PatientSummaryDto {
  email: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  notes: string | null;
  clinic: { id: string; name: string };
  createdBy: { id: string; firstName: string; lastNamePaternal: string } | null;
  updatedAt: string;
}

export interface CreatePatientRequest {
  documentTypeCode: string;
  documentNumber: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal?: string | null;
  birthDate?: string | null;
  gender?: PatientGender | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  branchId?: string | null;
}

export interface UpdatePatientRequest {
  firstName?: string;
  lastNamePaternal?: string;
  lastNameMaternal?: string | null;
  birthDate?: string | null;
  gender?: PatientGender | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  branchId?: string | null;
  active?: boolean;
}

export interface PatientsListQuery {
  search?: string;
  active?: boolean;
  branchId?: string;
}

const PE_PHONE_PATTERN = /^9\d{8}$/;

export interface PhoneValidationResult {
  ok: boolean;
  message?: string;
  normalized: string;
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function validatePeruMobile(raw: string): PhoneValidationResult {
  const normalized = normalizePhone(raw);
  if (!PE_PHONE_PATTERN.test(normalized)) {
    return {
      ok: false,
      normalized,
      message: "Debe ser un celular peruano de 9 dígitos que empiece con 9",
    };
  }
  return { ok: true, normalized };
}
