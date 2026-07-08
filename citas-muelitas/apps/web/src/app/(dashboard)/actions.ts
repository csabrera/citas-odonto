"use server";

import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { clearSessionCookies, readRefreshToken } from "@/lib/session";

export async function logoutAction(): Promise<void> {
  const refreshToken = readRefreshToken();
  if (refreshToken) {
    try {
      await api<void>("/auth/logout", {
        method: "POST",
        body: { refreshToken },
      });
    } catch {
      // best-effort: still clear local cookies below
    }
  }
  clearSessionCookies();
  redirect("/login");
}
