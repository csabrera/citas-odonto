"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Building2,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
} from "lucide-react";
import type { NavIconName, NavLink as NavLinkT } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";
import { UserMenu } from "@/components/user-menu";

const ICON_MAP: Record<NavIconName, LucideIcon> = {
  panel: LayoutDashboard,
  patients: Users,
  agenda: CalendarClock,
  encounters: Stethoscope,
  invoices: Receipt,
  team: UserCog,
  services: ClipboardList,
  branches: Building2,
  users: ShieldCheck,
};

export function MobileTopbar({
  links,
  user,
  branchName,
}: {
  links: NavLinkT[];
  user: {
    firstName: string;
    lastNamePaternal: string;
    roleCode: string;
    roleName: string;
  };
  branchName: string | null;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-md border border-border text-foreground"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <BrandMark size="sm" />
        </div>
        <UserMenu
          firstName={user.firstName}
          lastNamePaternal={user.lastNamePaternal}
          roleCode={user.roleCode}
          roleName={user.roleName}
          branchName={branchName}
        />
      </div>

      {open && (
        <div className="border-t border-border bg-card">
          <nav className="px-3 py-3">
            <ul className="space-y-0.5">
              {links.map((l) => {
                const Icon = ICON_MAP[l.icon];
                const active =
                  pathname === l.href || pathname.startsWith(`${l.href}/`);
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          active ? "text-primary" : "text-muted-foreground/70"
                        )}
                      />
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
}
