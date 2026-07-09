import { redirect } from "next/navigation";
import Link from "next/link";
import type { MeResponse } from "@muelitas/shared-types";
import { api, ApiError } from "@/lib/api";
import { readAccessToken, clearSessionCookies } from "@/lib/session";
import { navFor } from "@/lib/nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "./actions";

async function fetchMe(): Promise<MeResponse> {
  const token = readAccessToken();
  if (!token) redirect("/login");
  try {
    return await api<MeResponse>("/auth/me", { accessToken: token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearSessionCookies();
      redirect("/login");
    }
    throw err;
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const me = await fetchMe();
  if (me.mustChangePassword) redirect("/cambiar-password");
  const links = navFor(me.role.code);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/panel" className="flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground text-sm">
              🦷
            </span>
            <span className="tracking-tight">Muelitas</span>
          </Link>
          <nav className="flex items-center gap-6 text-sm text-muted-foreground">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="hover:text-foreground transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <span className="text-foreground/70">
              {me.firstName} {me.lastNamePaternal}{" "}
              <span className="ml-1 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">
                {me.role.code}
              </span>
            </span>
            <Link
              href="/cambiar-password"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              title="Cambiar mi contraseña"
            >
              Clave
            </Link>
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-sm text-muted-foreground hover:text-destructive transition-colors"
              >
                Salir
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
