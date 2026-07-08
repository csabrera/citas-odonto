"use server";

import { redirect } from "next/navigation";
import type { ChangePasswordRequest } from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ChangePasswordActionResult {
  ok: boolean;
  message?: string;
}

export async function changePasswordAction(
  input: ChangePasswordRequest
): Promise<ChangePasswordActionResult> {
  try {
    await apiWithSession<void>("/auth/change-password", {
      method: "POST",
      body: input,
    });
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) {
        return { ok: false, message: "La contraseña actual no es correcta." };
      }
      if (err.status === 400) {
        return { ok: false, message: err.message || "Datos inválidos." };
      }
      return { ok: false, message: err.message || "Error al cambiar la contraseña." };
    }
    return { ok: false, message: "No se pudo conectar con el servidor." };
  }
  redirect("/panel");
}
