// -----------------------------------------------------------------------------
// Roles de la aplicación — fuente única.
//
// En la base de datos el enum `app_role` conserva además los valores históricos
// `parent` y `player`, que ya no se asignan a nadie. La app los ignora.
// -----------------------------------------------------------------------------

export type Role = "admin" | "coach" | "family" | "senior" | "staff";

export const ROLES: Role[] = ["admin", "coach", "family", "senior", "staff"];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador",
  coach: "Entrenador",
  family: "Adultos Responsables",
  senior: "Jugador Senior",
  staff: "Staff",
};

/** Orden de prioridad para elegir el rol «principal» cuando alguien tiene
 * varios. Un adulto responsable (family) manda sobre senior/staff porque su
 * panel incluye el selector de perfiles de sus hijos. */
const PRIORITY: Role[] = ["admin", "coach", "family", "senior", "staff"];

export function isRole(value: string): value is Role {
  return (ROLES as string[]).includes(value);
}

/** Filtra los valores de rol desconocidos o históricos. */
export function knownRoles(values: string[]): Role[] {
  return values.filter(isRole);
}

/** Rol principal de una lista de roles. Sin roles conocidos → `family`
 * (es el rol que la base de datos asigna a toda alta nueva). */
export function primaryRole(roles: string[]): Role {
  const known = knownRoles(roles);
  return PRIORITY.find((r) => known.includes(r)) ?? "family";
}

/** Roles que deben completar el registro obligatorio (datos + documentos)
 * antes de usar la app. Admin y entrenador los da de alta el club. */
export const ROLES_REQUIRING_REGISTRATION: Role[] = ["family", "senior", "staff"];
