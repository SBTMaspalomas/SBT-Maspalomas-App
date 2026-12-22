// Piezas comunes de las funciones que crean cuentas (admin-provision-parents y
// admin-create-user): comprobación de administrador, usuarios y contraseñas.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// Debe coincidir EXACTAMENTE con SYNTHETIC_EMAIL_DOMAIN en src/lib/username.ts.
const SYNTHETIC_DOMAIN = "sbtmaspalomas.local";

/** Email de Auth de una cuenta con usuario. El login (src/lib/username.ts) lo
 * pasa a minúsculas. */
export const syntheticEmail = (username: string): string =>
  `${username.toLowerCase()}@${SYNTHETIC_DOMAIN}`;

export const isSyntheticEmail = (email: string): boolean =>
  email.toLowerCase().endsWith(`@${SYNTHETIC_DOMAIN}`);

/** Error con un texto en español pensado para mostrarse al administrador. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Exige que quien llama sea administrador. Devuelve su id y un cliente
 * service_role (que se salta RLS). Consulta `user_roles` directamente, sin
 * depender de grants sobre has_role. */
export async function requireAdmin(
  req: Request,
): Promise<{ admin: SupabaseClient; callerId: string }> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) throw new HttpError(401, "No autenticado");
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await caller.auth.getUser();
  if (userErr || !userData.user) throw new HttpError(401, "No autenticado");
  const callerId = userData.user.id;

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: roleRow, error: roleErr } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", callerId)
    .eq("role", "admin")
    .maybeSingle();
  if (roleErr) throw new HttpError(500, "Error comprobando permisos");
  if (!roleRow) throw new HttpError(403, "Solo administradores");
  return { admin, callerId };
}

// Palabra en ASCII (sin acentos ni símbolos) para el nombre de usuario.
function asciiWord(input: string): string {
  return (input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]/g, "");
}

// Usuario con el formato del club «Nombre.A-AA» (el mismo que el código de
// familia de compute_family_reference_code): primer nombre con la inicial en
// mayúscula y el resto en minúsculas, inicial del primer apellido en mayúscula
// y, si se conoce, el año de nacimiento con dos cifras.
export function usernameRoot(
  firstName: string,
  lastName: string,
  birthDate?: string | null,
): string {
  const first = asciiWord(firstName.trim().split(/\s+/)[0] ?? "");
  const name = first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : "Familia";
  const initial = asciiWord(lastName.trim())[0]?.toUpperCase() ?? "X";
  const year = birthDate && /^\d{4}-/.test(birthDate) ? `-${birthDate.slice(2, 4)}` : "";
  return `${name}.${initial}${year}`;
}

export function randomPassword(len = 12): string {
  // Sin caracteres ambiguos (0/O, 1/l/I) para que sea fácil de dictar.
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

/** ¿Está ocupado este usuario? La unicidad no distingue mayúsculas (índice
 * lower(username)). `username` solo puede llevar letras, cifras, «.» y «-», así
 * que ilike compara sin comodines. */
export async function usernameTaken(admin: SupabaseClient, username: string): Promise<boolean> {
  const { data, error } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function uniqueUsername(admin: SupabaseClient, root: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    if (!(await usernameTaken(admin, candidate))) return candidate;
  }
  // Colisión extrema: sufijo aleatorio.
  return `${root}-${Math.floor(1000 + Math.random() * 9000)}`;
}
