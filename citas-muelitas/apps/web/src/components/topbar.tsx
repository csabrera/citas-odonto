"use client";

import { usePathname } from "next/navigation";
import { UserMenu } from "@/components/user-menu";
import { LiveClock } from "@/components/live-clock";

const TITLE_MAP: Array<{ prefix: string; title: string; sub?: string }> = [
  { prefix: "/panel", title: "Panel", sub: "Resumen del día" },
  { prefix: "/citas", title: "Agenda", sub: "Citas y calendario" },
  { prefix: "/pacientes", title: "Pacientes", sub: "Registro clínico" },
  { prefix: "/atenciones", title: "Atenciones", sub: "Flujo del día" },
  { prefix: "/comprobantes", title: "Comprobantes", sub: "Emisiones y cobros" },
  { prefix: "/reportes", title: "Reportes", sub: "Ingresos y producción" },
  { prefix: "/configuracion/apariencia", title: "Apariencia", sub: "Configuración" },
  { prefix: "/configuracion/colaboradores", title: "Colaboradores", sub: "Configuración" },
  { prefix: "/configuracion/servicios", title: "Servicios", sub: "Configuración" },
  { prefix: "/configuracion/sedes", title: "Sedes", sub: "Configuración" },
  { prefix: "/configuracion/usuarios", title: "Usuarios", sub: "Configuración" },
  { prefix: "/cambiar-password", title: "Cambiar contraseña" },
];

interface TopBarProps {
  clinic: string;
  branch: string | null;
  user: {
    firstName: string;
    lastNamePaternal: string;
    roleCode: string;
    roleName: string;
  };
}

export function TopBar({ clinic, branch, user }: TopBarProps) {
  const pathname = usePathname();
  const match = TITLE_MAP.find((t) => pathname.startsWith(t.prefix)) ?? {
    title: "muelitas",
    sub: undefined,
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 lg:px-8">
        {/* Izquierda: título de sección */}
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {match.sub ?? clinic}
          </p>
          <h1 className="truncate text-xl font-medium tracking-tight text-foreground">
            {match.title}
          </h1>
        </div>

        {/* Centro: fecha, reloj y sede */}
        <div className="hidden items-center gap-4 md:flex">
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <span className="text-foreground/80">{clinic}</span>
              {branch ? (
                <>
                  <span className="mx-1.5 text-border">·</span>
                  <span>{branch}</span>
                </>
              ) : null}
            </p>
            <LiveClock className="num text-sm font-medium text-foreground/90" />
          </div>
        </div>

        {/* Derecha: user menu */}
        <div className="flex items-center justify-end gap-3">
          <UserMenu
            firstName={user.firstName}
            lastNamePaternal={user.lastNamePaternal}
            roleCode={user.roleCode}
            roleName={user.roleName}
            branchName={branch}
          />
        </div>
      </div>
    </header>
  );
}
