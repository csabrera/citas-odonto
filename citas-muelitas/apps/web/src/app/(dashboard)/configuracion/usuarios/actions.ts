"use server";

import { revalidatePath } from "next/cache";
import type {
  CreateUserRequest,
  ResetPasswordRequest,
  UpdateUserRequest,
  UserDetailDto,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export interface CreatedUserResult extends ActionResult {
  user?: UserDetailDto;
}

export async function createUserAction(
  input: CreateUserRequest
): Promise<CreatedUserResult> {
  try {
    const user = await apiWithSession<UserDetailDto>("/users", {
      method: "POST",
      body: input,
    });
    revalidatePath("/configuracion/usuarios");
    return { ok: true, user };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo crear el usuario.") };
  }
}

export async function updateUserAction(
  id: string,
  input: UpdateUserRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<UserDetailDto>(`/users/${id}`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/usuarios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo actualizar el usuario.") };
  }
}

export async function resetPasswordAction(
  id: string,
  input: ResetPasswordRequest = {}
): Promise<ActionResult> {
  try {
    await apiWithSession<void>(`/users/${id}/password`, {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/configuracion/usuarios");
    return { ok: true };
  } catch (err) {
    return { ok: false, message: extractError(err, "No se pudo resetear la contraseña.") };
  }
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Ya existe un usuario con ese documento en la clínica.";
    if (err.status === 403) return err.message || "Acción no permitida.";
    if (err.status === 400) return err.message || "Datos inválidos.";
    return err.message || fallback;
  }
  return fallback;
}
