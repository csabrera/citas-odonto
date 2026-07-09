"use server";

import { revalidatePath } from "next/cache";
import type {
  AppointmentDetailDto,
  ChangeAppointmentStatusRequest,
  CreateAppointmentRequest,
  UpdateAppointmentRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createAppointmentAction(
  input: CreateAppointmentRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<AppointmentDetailDto>("/appointments", {
      method: "POST",
      body: input,
    });
    revalidatePath("/citas");
    revalidatePath("/panel");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear la cita.") };
  }
}

export async function updateAppointmentAction(
  id: string,
  input: UpdateAppointmentRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<AppointmentDetailDto>(`/appointments/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/citas");
    revalidatePath("/panel");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar la cita.") };
  }
}

export async function changeAppointmentStatusAction(
  id: string,
  input: ChangeAppointmentStatusRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<AppointmentDetailDto>(`/appointments/${id}/status`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/citas");
    revalidatePath("/panel");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo cambiar el estado.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return err.message || "Conflicto de horario con otra cita.";
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}

export async function searchPatientsAction(search: string) {
  if (!search || search.trim().length < 2) return [];
  const qs = new URLSearchParams({ search: search.trim(), active: "true" });
  return apiWithSession<
    Array<{
      id: string;
      firstName: string;
      lastNamePaternal: string;
      lastNameMaternal: string | null;
      documentType: { code: string };
      documentNumber: string;
      phone: string | null;
    }>
  >(`/patients?${qs.toString()}`);
}
