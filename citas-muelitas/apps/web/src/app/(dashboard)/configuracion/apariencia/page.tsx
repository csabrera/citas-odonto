import type { ClinicSettingsDto } from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { AppearanceForm } from "./appearance-form";

export const dynamic = "force-dynamic";

export default async function AparienciaPage() {
  const settings = await apiWithSession<ClinicSettingsDto>("/clinic-settings");
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Configuración
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Apariencia</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Personaliza el nombre visible del sistema y los colores principales.
          Los cambios se aplican a todos los usuarios al iniciar sesión.
        </p>
      </div>
      <AppearanceForm initial={settings} />
    </div>
  );
}
