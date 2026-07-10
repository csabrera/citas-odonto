"use server";

import { revalidatePath } from "next/cache";
import type {
  ClinicSettingsDto,
  UpdateClinicSettingsRequest,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export async function updateClinicSettingsAction(
  input: UpdateClinicSettingsRequest
): Promise<ActionResult> {
  try {
    await apiWithSession<ClinicSettingsDto>("/clinic-settings", {
      method: "PATCH",
      body: input,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    if (err instanceof ApiError) {
      return { ok: false, message: err.message || "No se pudo guardar." };
    }
    return { ok: false, message: "No se pudo guardar la apariencia." };
  }
}
