"use server";

import { revalidatePath } from "next/cache";
import type {
  BranchDetailDto,
  CreateBranchRequest,
  UpdateBranchRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createBranchAction(input: CreateBranchRequest): Promise<ActionResult> {
  try {
    await apiWithSession<BranchDetailDto>("/branches", { method: "POST", body: input });
    revalidatePath("/configuracion/sedes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear la sede.") };
  }
}

export async function updateBranchAction(
  id: string,
  input: UpdateBranchRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<BranchDetailDto>(`/branches/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/sedes");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar la sede.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Ya existe una sede con ese nombre.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    if (err.status === 403) return "Acción no permitida.";
    return err.message || fallback;
  }
  return fallback;
}
