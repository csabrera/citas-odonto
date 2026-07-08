import type { DocumentTypeDto } from "@muelitas/shared-types";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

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

export default async function LoginPage() {
  const documentTypes = await fetchDocumentTypes();

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-sky-50 via-white to-sky-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-sky-300/40 blur-3xl animate-float-slow dark:bg-sky-500/20" />
        <div
          className="absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-emerald-300/30 blur-3xl animate-float-slow dark:bg-emerald-500/20"
          style={{ animationDelay: "2s" }}
        />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 py-12 lg:grid-cols-2">
        <div className="hidden flex-col justify-between lg:flex">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <span className="text-xl">🦷</span>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Bienvenido a</p>
              <p className="text-lg font-semibold tracking-tight">citas-muelitas</p>
            </div>
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tight text-foreground/90">
              Gestión clínica sin fricción.
            </h1>
            <p className="max-w-md text-muted-foreground">
              Agenda, historial clínico, servicios y reportes — en un solo lugar. Diseñado para
              equipos dentales en crecimiento.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Muelitas</p>
        </div>

        <div className="w-full">
          <Card className="mx-auto w-full max-w-md border-border/50 bg-card/70 backdrop-blur-xl shadow-xl shadow-primary/5">
            <CardHeader className="space-y-2">
              <CardTitle className="text-2xl">Iniciar sesión</CardTitle>
              <CardDescription>
                Ingresa con tu tipo y número de documento.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LoginForm documentTypes={documentTypes} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
