import type { ClinicSettingsDto, DocumentTypeDto } from "@muelitas/shared-types";
import { DEFAULT_DISPLAY_NAME } from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { LoginForm } from "./login-form";
import { LoginHero } from "./login-hero";

export const dynamic = "force-dynamic";

async function fetchDocumentTypes(): Promise<DocumentTypeDto[]> {
  try {
    return await api<DocumentTypeDto[]>("/catalogs/document-types");
  } catch {
    return [
      { id: "fallback-dni", code: "DNI", name: "Documento Nacional de Identidad" },
      { id: "fallback-ce", code: "CE", name: "Carnet de Extranjería" },
    ];
  }
}

async function fetchBrand(): Promise<{ name: string }> {
  try {
    const s = await api<ClinicSettingsDto>("/public/branding");
    return { name: s.displayName };
  } catch {
    return { name: DEFAULT_DISPLAY_NAME };
  }
}

export default async function LoginPage() {
  const [documentTypes, brand] = await Promise.all([
    fetchDocumentTypes(),
    fetchBrand(),
  ]);
  const year = new Date().getFullYear();

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-[3fr_2fr]">
      {/* Hero visual — 60% desktop */}
      <LoginHero brandName={brand.name} />

      {/* Form — 40% desktop, 100% mobile */}
      <div className="flex min-h-screen flex-col bg-card lg:bg-background">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-5 lg:hidden">
          <span className="display text-xl">
            {brand.name}<span className="text-brand">.</span>
          </span>
          <span className="num text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Lima · PE
          </span>
        </div>

        <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10 lg:py-16">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Iniciar sesión
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                Bienvenido de vuelta
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Ingresa tu documento y contraseña para continuar.
              </p>
            </div>

            <LoginForm documentTypes={documentTypes} />

            <p className="mt-8 rounded-md border border-border/60 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground/80">¿Olvidaste tu contraseña?</span>{" "}
              Pide a Administración de tu clínica que la restablezca.
            </p>
          </div>
        </main>

        <footer className="flex items-baseline justify-between border-t border-border/60 px-6 py-4 text-[11px] text-muted-foreground lg:px-10">
          <span>© {year} · <span className="capitalize">{brand.name}</span></span>
          <span className="num">v0.1</span>
        </footer>
      </div>
    </div>
  );
}
