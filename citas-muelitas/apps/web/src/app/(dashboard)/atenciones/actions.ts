"use server";

import { revalidatePath } from "next/cache";
import type {
  AddEncounterServiceRequest,
  AppointmentSummaryDto,
  CreateEncounterRequest,
  EncounterDetailDto,
  PatientSummaryDto,
  TransitionEncounterRequest,
  UpdateEncounterRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
  encounterId?: string;
}

export async function createEncounterAction(
  input: CreateEncounterRequest
): Promise<ActionResult> {
  try {
    const created = await apiWithSession<EncounterDetailDto>("/encounters", {
      method: "POST",
      body: input,
    });
    revalidatePath("/atenciones");
    revalidatePath("/citas");
    return { ok: true, encounterId: created.id };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear la atención.") };
  }
}

export async function updateEncounterAction(
  id: string,
  input: UpdateEncounterRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<EncounterDetailDto>(`/encounters/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath(`/atenciones/${id}`);
    revalidatePath("/atenciones");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar la atención.") };
  }
}

export async function transitionEncounterAction(
  id: string,
  input: TransitionEncounterRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<EncounterDetailDto>(`/encounters/${id}/status`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath(`/atenciones/${id}`);
    revalidatePath("/atenciones");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo cambiar el estado.") };
  }
}

export async function addEncounterServiceAction(
  id: string,
  input: AddEncounterServiceRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<EncounterDetailDto>(`/encounters/${id}/services`, {
      method: "POST",
      body: input,
    });
    revalidatePath(`/atenciones/${id}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo agregar el servicio.") };
  }
}

export async function removeEncounterServiceAction(
  id: string,
  serviceRowId: string
): Promise<ActionResult> {
  try {
    await apiWithSession<EncounterDetailDto>(
      `/encounters/${id}/services/${serviceRowId}`,
      { method: "DELETE" }
    );
    revalidatePath(`/atenciones/${id}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo eliminar el servicio.") };
  }
}

export async function searchAppointmentsForCheckInAction(
  date: string
): Promise<AppointmentSummaryDto[]> {
  const qs = new URLSearchParams({ date });
  const rows = await apiWithSession<AppointmentSummaryDto[]>(
    `/appointments?${qs.toString()}`
  );
  return rows.filter((a) => a.status === "SCHEDULED" || a.status === "CONFIRMED");
}

export async function searchPatientsForEncounterAction(
  search: string
): Promise<PatientSummaryDto[]> {
  if (!search || search.trim().length < 2) return [];
  const qs = new URLSearchParams({ search: search.trim(), active: "true" });
  try {
    return await apiWithSession<PatientSummaryDto[]>(`/patients?${qs.toString()}`);
  } catch {
    return [];
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return err.message || "Conflicto: la cita ya tiene atención.";
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
