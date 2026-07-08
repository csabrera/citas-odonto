import { redirect } from "next/navigation";
import type { MeResponse } from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { clearSessionCookies, readAccessToken } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const token = readAccessToken();
  if (!token) redirect("/login");

  let me: MeResponse;
  try {
    me = await apiWithSession<MeResponse>("/auth/me");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearSessionCookies();
      redirect("/login");
    }
    throw err;
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-sky-50 via-white to-sky-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="relative mx-auto flex min-h-screen w-full max-w-lg items-center justify-center px-6 py-12">
        <Card className="w-full border-border/50 bg-card/80 backdrop-blur-xl shadow-xl shadow-primary/5">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl">Cambiar contraseña</CardTitle>
            <CardDescription>
              Hola {me.firstName}, actualiza tu contraseña para continuar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm forced={me.mustChangePassword} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
