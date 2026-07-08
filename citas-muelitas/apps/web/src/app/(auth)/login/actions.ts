"use server";

import { redirect } from "next/navigation";
import type { LoginRequest, LoginResponse } from "@muelitas/shared-types";
import { api, ApiError } from "@/lib/api";
import { setSessionCookies } from "@/lib/session";

export interface LoginActionResult {
  ok: boolean;
  message?: string;
}

export async function loginAction(input: LoginRequest): Promise<LoginActionResult> {
  try {
    const tokens = await api<LoginResponse>("/auth/login", {
      method: "POST",
      body: input,
    });
    setSessionCookies(tokens);
  } catch (err) {
    if (err instanceof ApiError) {
      const message =
        err.status === 401
          ? "Credenciales inválidas. Verifica tu tipo y número de documento."
          : "No se pudo iniciar sesión. Intenta de nuevo.";
      return { ok: false, message };
    }
    return { ok: false, message: "No se pudo conectar con el servidor." };
  }
  redirect("/panel");
}
