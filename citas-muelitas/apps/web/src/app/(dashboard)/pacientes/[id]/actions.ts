"use server";

import { revalidatePath } from "next/cache";
import type {
  AllergyDto,
  CreateAllergyRequest,
  CreateMedicalHistoryEntryRequest,
  MedicalHistoryEntryDto,
  UpdateAllergyRequest,
  VoidMedicalHistoryEntryRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createMedicalHistoryEntryAction(
  patientId: string,
  input: CreateMedicalHistoryEntryRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<MedicalHistoryEntryDto>(
      `/patients/${patientId}/medical-history`,
      { method: "POST", body: input }
    );
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo guardar la entrada.") };
  }
}

export async function voidMedicalHistoryEntryAction(
  patientId: string,
  entryId: string,
  input: VoidMedicalHistoryEntryRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<MedicalHistoryEntryDto>(
      `/medical-history/${entryId}/void`,
      { method: "PATCH", body: input }
    );
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo anular la entrada.") };
  }
}

export async function createAllergyAction(
  patientId: string,
  input: CreateAllergyRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<AllergyDto>(`/patients/${patientId}/allergies`, {
      method: "POST",
      body: input,
    });
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo registrar la alergia.") };
  }
}

export async function updateAllergyAction(
  patientId: string,
  allergyId: string,
  input: UpdateAllergyRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<AllergyDto>(`/allergies/${allergyId}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar la alergia.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
