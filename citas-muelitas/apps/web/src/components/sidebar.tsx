"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  Palette,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { NavIconName, NavLink as NavLinkT } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

const ICON_MAP: Record<NavIconName, LucideIcon> = {
  panel: LayoutDashboard,
  patients: Users,
  agenda: CalendarClock,
  encounters: Stethoscope,
  invoices: Receipt,
  reports: BarChart3,
  team: UserCog,
  services: ClipboardList,
  branches: Building2,
  users: ShieldCheck,
  appearance: Palette,
};

const GROUP_LABEL: Record<NavLinkT["group"], string> = {
  operar: "Operación",
  configurar: "Configuración",
};

export function Sidebar({
  links,
  brandName,
}: {
  links: NavLinkT[];
  brandName: string;
}) {
  const pathname = usePathname();
  const operar = links.filter((l) => l.group === "operar");
  const configurar = links.filter((l) => l.group === "configurar");

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-border bg-card lg:flex">
      <div className="flex h-16 items-center border-b border-border px-6">
        <BrandMark size="md" name={brandName} />
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-6">
        <SidebarGroup label={GROUP_LABEL.operar} links={operar} pathname={pathname} />
        {configurar.length > 0 && (
          <div className="mt-8">
            <SidebarGroup
              label={GROUP_LABEL.configurar}
              links={configurar}
              pathname={pathname}
            />
          </div>
        )}
      </nav>

      <div className="border-t border-border px-6 py-4">
        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Sistema clínico
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground/70">
          v0.1 · {brandName}
        </p>
      </div>
    </aside>
  );
}

function SidebarGroup({
  label,
  links,
  pathname,
}: {
  label: string;
  links: NavLinkT[];
  pathname: string;
}) {
  return (
    <div>
      <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
        {label}
      </p>
      <ul className="space-y-1">
        {links.map((l) => {
          const Icon = ICON_MAP[l.icon];
          const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                className={cn(
                  "group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-y-1.5 -left-4 w-[3px] rounded-r-full bg-brand"
                  />
                )}
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0 transition-colors",
                    active
                      ? "text-primary"
                      : "text-muted-foreground/70 group-hover:text-foreground"
                  )}
                />
                <span className="truncate">{l.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
