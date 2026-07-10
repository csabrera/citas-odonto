export type NavIconName =
  | "panel"
  | "patients"
  | "agenda"
  | "encounters"
  | "invoices"
  | "reports"
  | "team"
  | "services"
  | "branches"
  | "users"
  | "appearance";

export interface NavLink {
  href: string;
  label: string;
  icon: NavIconName;
  group: "operar" | "configurar";
  allowedRoles: readonly string[];
}

export const DASHBOARD_NAV: readonly NavLink[] = [
  {
    href: "/panel",
    label: "Panel",
    icon: "panel",
    group: "operar",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/citas",
    label: "Agenda",
    icon: "agenda",
    group: "operar",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/pacientes",
    label: "Pacientes",
    icon: "patients",
    group: "operar",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/atenciones",
    label: "Atenciones",
    icon: "encounters",
    group: "operar",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/comprobantes",
    label: "Comprobantes",
    icon: "invoices",
    group: "operar",
    allowedRoles: ["ADMIN", "RECEPCION", "CONTABILIDAD"],
  },
  {
    href: "/reportes",
    label: "Reportes",
    icon: "reports",
    group: "operar",
    allowedRoles: ["ADMIN", "CONTABILIDAD"],
  },
  {
    href: "/configuracion/colaboradores",
    label: "Colaboradores",
    icon: "team",
    group: "configurar",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/servicios",
    label: "Servicios",
    icon: "services",
    group: "configurar",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/sedes",
    label: "Sedes",
    icon: "branches",
    group: "configurar",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/usuarios",
    label: "Usuarios",
    icon: "users",
    group: "configurar",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/apariencia",
    label: "Apariencia",
    icon: "appearance",
    group: "configurar",
    allowedRoles: ["ADMIN"],
  },
];

export function navFor(roleCode: string): NavLink[] {
  return DASHBOARD_NAV.filter((link) => link.allowedRoles.includes(roleCode));
}
