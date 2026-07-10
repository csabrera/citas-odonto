"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { ChevronDown, KeyRound, LogOut, Moon, Sun, Monitor } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/app/(dashboard)/actions";

interface UserMenuProps {
  firstName: string;
  lastNamePaternal: string;
  roleCode: string;
  roleName: string;
  branchName: string | null;
}

const THEMES = [
  { code: "light", label: "Claro", Icon: Sun },
  { code: "dark", label: "Oscuro", Icon: Moon },
  { code: "system", label: "Sistema", Icon: Monitor },
] as const;

export function UserMenu({
  firstName,
  lastNamePaternal,
  roleCode,
  roleName,
  branchName,
}: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const initials =
    (firstName?.[0] ?? "") + (lastNamePaternal?.[0] ?? "");
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const current = mounted ? theme ?? resolvedTheme : "light";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card py-1 pl-1 pr-3 text-left transition-colors hover:border-brand/60 hover:bg-accent/40"
          aria-label="Menú de usuario"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-[12px] font-semibold uppercase text-primary-foreground">
            {initials}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-[12px] font-medium leading-tight text-foreground">
              {firstName} {lastNamePaternal}
            </span>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-brand">
              {roleCode}
            </span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-64 p-0">
        {/* Header del menú */}
        <div className="border-b border-border/60 px-4 py-3.5">
          <p className="text-sm font-medium leading-tight">
            {firstName} {lastNamePaternal}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {roleName}
            {branchName ? ` · ${branchName}` : ""}
          </p>
        </div>

        {/* Tema */}
        <div className="border-b border-border/60 px-3 py-3">
          <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Tema
          </p>
          <div className="grid grid-cols-3 gap-1">
            {THEMES.map((t) => {
              const active = current === t.code;
              const Icon = t.Icon;
              return (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setTheme(t.code)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-[11px] transition-colors",
                    active
                      ? "border-brand/60 bg-brand/10 text-foreground"
                      : "border-border/60 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                  )}
                  aria-pressed={active}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Acciones */}
        <div className="p-1.5">
          <Link
            href="/cambiar-password"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent/50"
          >
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            Cambiar contraseña
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </form>
        </div>

        <div className="border-t border-border/60 px-4 py-2.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-brand">
            {roleCode}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
