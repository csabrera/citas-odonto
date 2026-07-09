"use server";

import { revalidatePath } from "next/cache";
import type {
  CreateDentistScheduleRequest,
  DentistScheduleDto,
  UpdateDentistScheduleRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function listSchedulesAction(
  dentistId: string
): Promise<DentistScheduleDto[]> {
  return apiWithSession<DentistScheduleDto[]>(`/users/${dentistId}/schedules`);
}

export async function createScheduleAction(
  dentistId: string,
  input: CreateDentistScheduleRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<DentistScheduleDto>(`/users/${dentistId}/schedules`, {
      method: "POST",
      body: input,
    });
    revalidatePath("/configuracion/colaboradores");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear el horario.") };
  }
}

export async function updateScheduleAction(
  id: string,
  input: UpdateDentistScheduleRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<DentistScheduleDto>(`/schedules/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/colaboradores");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar el horario.") };
  }
}

export async function deleteScheduleAction(id: string): Promise<ActionResult> {
  try {
    await apiWithSession<void>(`/schedules/${id}`, { method: "DELETE" });
    revalidatePath("/configuracion/colaboradores");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo eliminar el horario.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return err.message || "Se solapa con otro horario.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
