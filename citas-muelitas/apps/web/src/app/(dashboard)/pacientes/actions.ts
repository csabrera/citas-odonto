"use server";

import { revalidatePath } from "next/cache";
import type {
  CreatePatientRequest,
  PatientDetailDto,
  UpdatePatientRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createPatientAction(input: CreatePatientRequest): Promise<ActionResult> {
  try {
    await apiWithSession<PatientDetailDto>("/patients", {
      method: "POST",
      body: input,
    });
    revalidatePath("/pacientes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo registrar al paciente.") };
  }
}

export async function updatePatientAction(
  id: string,
  input: UpdatePatientRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<PatientDetailDto>(`/patients/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/pacientes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar el paciente.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Ya existe un paciente con ese documento en la clínica.";
    if (err.status === 403) return err.message || "Acción no permitida para tu rol.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
