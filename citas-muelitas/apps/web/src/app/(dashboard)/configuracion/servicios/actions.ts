"use server";

import { revalidatePath } from "next/cache";
import type {
  CreateServiceCategoryRequest,
  CreateServiceRequest,
  ServiceCategoryDto,
  ServiceDetailDto,
  UpdateServiceCategoryRequest,
  UpdateServiceRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createCategoryAction(
  input: CreateServiceCategoryRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<ServiceCategoryDto>("/service-categories", {
      method: "POST",
      body: input,
    });
    revalidatePath("/configuracion/servicios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear la categoría.") };
  }
}

export async function updateCategoryAction(
  id: string,
  input: UpdateServiceCategoryRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<ServiceCategoryDto>(`/service-categories/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/servicios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar la categoría.") };
  }
}

export async function createServiceAction(
  input: CreateServiceRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<ServiceDetailDto>("/services", { method: "POST", body: input });
    revalidatePath("/configuracion/servicios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear el servicio.") };
  }
}

export async function updateServiceAction(
  id: string,
  input: UpdateServiceRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<ServiceDetailDto>(`/services/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/servicios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar el servicio.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return err.message || "Código ya en uso.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    if (err.status === 403) return "Acción no permitida.";
    return err.message || fallback;
  }
  return fallback;
}
