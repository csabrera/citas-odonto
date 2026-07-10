export interface NavLink {
  href: string;
  label: string;
  allowedRoles: readonly string[];
}

export const DASHBOARD_NAV: readonly NavLink[] = [
  {
    href: "/panel",
    label: "Panel",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/pacientes",
    label: "Pacientes",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/citas",
    label: "Agenda",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/atenciones",
    label: "Atenciones",
    allowedRoles: ["ADMIN", "DENTISTA", "RECEPCION", "ASISTENTE"],
  },
  {
    href: "/configuracion/colaboradores",
    label: "Colaboradores",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/servicios",
    label: "Servicios",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/sedes",
    label: "Sedes",
    allowedRoles: ["ADMIN"],
  },
  {
    href: "/configuracion/usuarios",
    label: "Usuarios",
    allowedRoles: ["ADMIN"],
  },
];

export function navFor(roleCode: string): NavLink[] {
  return DASHBOARD_NAV.filter((link) => link.allowedRoles.includes(roleCode));
}
