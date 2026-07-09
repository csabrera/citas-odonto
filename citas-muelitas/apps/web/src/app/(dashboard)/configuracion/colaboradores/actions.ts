"use server";

import { revalidatePath } from "next/cache";
import type {
  CreateUserRequest,
  UpdateUserRequest,
  UserDetailDto,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function createCollaboratorAction(
  input: Omit<CreateUserRequest, "roleCode">
): Promise<ActionResult> {
  try {
    await apiWithSession<UserDetailDto>("/users", {
      method: "POST",
      body: { ...input, roleCode: "DENTISTA" },
    });
    revalidatePath("/configuracion/colaboradores");
    revalidatePath("/configuracion/usuarios");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "No se pudo crear el colaborador."),
    };
  }
}

export async function updateCollaboratorAction(
  id: string,
  input: UpdateUserRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<UserDetailDto>(`/users/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/colaboradores");
    revalidatePath("/configuracion/usuarios");
    revalidatePath("/citas");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: extractError(err, "No se pudo actualizar el colaborador."),
    };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409)
      return "Ya existe un usuario con ese documento en la clínica.";
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
