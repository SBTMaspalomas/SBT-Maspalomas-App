// =============================================================================
// admin-provision-parents (Edge Function, service_role)
//
// Crea cuentas de padre/tutor (rol `family`) a partir de una lista de jugadores.
// Genera para cada uno un nombre de usuario único y una contraseña temporal, y
// guarda las credenciales en `provisioned_credentials` (tabla admin-only) para
// que el admin las distribuya. Sirve tanto para alta individual como masiva.
//
// El email de Supabase Auth es SINTÉTICO: `<username>@sbtmaspalomas.local`. El
// padre nunca lo ve; entra con su nombre de usuario. El flag
// user_metadata.must_change_password fuerza el cambio de contraseña al entrar.
//
// Seguridad: solo administradores. La autorización se resuelve consultando
// `user_roles` con el cliente service_role (no depende de grants sobre has_role).
//
// Hermanos: cada elemento de `parents` puede traer varios jugadores
// (`playerIds`), que quedan en la MISMA familia con una sola cuenta de tutor.
// Se mantiene `playerId` (uno solo) por compatibilidad.
//
// Atomicidad: si algo falla después de crear el usuario, se deshace lo hecho
// (se borra el usuario y la familia recién creada) para no dejar cuentas
// huérfanas sin familia.
//
// CORS: si la variable ALLOWED_ORIGIN está definida (una o varias URLs separadas
// por comas, p. ej. "https://app.sbtmaspalomas.es"), solo esas webs pueden
// llamar a la función desde el navegador. Si no está definida se acepta
// cualquier origen (la función sigue exigiendo un administrador autenticado).
// =============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Debe coincidir EXACTAMENTE con SYNTHETIC_EMAIL_DOMAIN en src/lib/username.ts.
const SYNTHETIC_DOMAIN = "sbtmaspalomas.local";
// Límite por llamada, para no agotar el tiempo máximo de la función.
const MAX_PER_CALL = 200;

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allow =
    ALLOWED_ORIGINS.length === 0 ? "*" : ALLOWED_ORIGINS.includes(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

interface ParentInput {
  /** Un jugador (forma antigua). */
  playerId?: string;
  /** Varios jugadores hermanos: una sola cuenta y una sola familia. */
  playerIds?: string[];
  childName?: string;
  fullName?: string;
  familyId?: string;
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
function usernameRoot(firstName: string, lastName: string, birthDate?: string | null): string {
  const first = asciiWord(firstName.trim().split(/\s+/)[0] ?? "");
  const name = first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : "Familia";
  const initial = asciiWord(lastName.trim())[0]?.toUpperCase() ?? "X";
  const year = birthDate && /^\d{4}-/.test(birthDate) ? `-${birthDate.slice(2, 4)}` : "";
  return `${name}.${initial}${year}`;
}

function randomPassword(len = 12): string {
  // Sin caracteres ambiguos (0/O, 1/l/I) para que sea fácil de dictar.
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

// deno-lint-ignore no-explicit-any
async function uniqueUsername(admin: any, root: string): Promise<string> {
  // La unicidad no distingue mayúsculas (índice lower(username)); `root` solo
  // lleva letras, cifras, «.» y «-», así que ilike compara sin comodines.
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const { data, error } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", candidate)
      .maybeSingle();
    if (error) throw error;
    if (!data) return candidate;
  }
  // Colisión extrema: sufijo aleatorio.
  return `${root}-${Math.floor(1000 + Math.random() * 9000)}`;
}

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (body: unknown, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1. Identificar al llamante desde su JWT.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "No autenticado" }, 401);
    const caller = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userErr } = await caller.auth.getUser();
    if (userErr || !userData.user) return json({ error: "No autenticado" }, 401);
    const callerId = userData.user.id;

    // 2. Cliente service_role (bypass RLS) + autorización de admin.
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: roleRow, error: roleErr } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr) return json({ error: "Error comprobando permisos" }, 500);
    if (!roleRow) return json({ error: "Solo administradores" }, 403);

    // 3. Entrada.
    const body = await req.json().catch(() => ({}));
    const parents: ParentInput[] = Array.isArray(body?.parents) ? body.parents : [];
    if (parents.length === 0) return json({ error: "No se indicaron jugadores/tutores" }, 400);

    if (parents.length > MAX_PER_CALL)
      return json({ error: `Como máximo ${MAX_PER_CALL} cuentas por envío` }, 400);

    const created: {
      playerId?: string;
      playerIds: string[];
      childName?: string;
      username: string;
      tempPassword: string;
    }[] = [];
    const failed: { playerId?: string; childName?: string; error: string }[] = [];

    // 4. Crear una cuenta por tutor (con uno o varios jugadores a su cargo).
    for (const p of parents) {
      const playerIds = Array.from(
        new Set([...(p.playerIds ?? []), ...(p.playerId ? [p.playerId] : [])]),
      );
      let newUserId: string | null = null;
      let createdFamilyId: string | null = null;
      try {
        const childName = (p.childName ?? "").trim();
        const guardianName =
          (p.fullName ?? "").trim() || (childName ? `Tutor/a de ${childName}` : "Tutor/a");
        // Usuario a partir del hijo/a mayor con fecha de nacimiento; si no hay
        // jugadores, del nombre indicado (del menor o, en su defecto, del tutor).
        const nameWords = (childName || (p.fullName ?? "")).trim().split(/\s+/);
        let root = usernameRoot(nameWords[0] ?? "", nameWords[1] ?? "");

        // 4.0 Comprobaciones previas: la familia (indicada o la de los jugadores)
        //     no puede tener ya un adulto responsable, y todos los hermanos deben
        //     estar en la misma familia o en ninguna.
        let familyId = p.familyId ?? null;
        if (playerIds.length > 0) {
          const { data: rows, error: pErr } = await admin
            .from("players")
            .select("id, family_id, first_name, last_name, full_name, birth_date")
            .in("id", playerIds);
          if (pErr) throw pErr;
          if ((rows ?? []).length !== playerIds.length) throw new Error("Algún jugador no existe");
          const fams = new Set(
            (rows ?? []).map((r: { family_id: string | null }) => r.family_id).filter(Boolean),
          );
          if (fams.size > 1)
            throw new Error("Los jugadores pertenecen a familias distintas; no se pueden agrupar");
          const playersFamily = fams.size === 1 ? (Array.from(fams)[0] as string) : null;
          if (familyId && playersFamily && familyId !== playersFamily)
            throw new Error("La familia indicada no coincide con la de los jugadores");
          familyId = familyId ?? playersFamily;

          type Row = {
            first_name: string | null;
            last_name: string | null;
            full_name: string | null;
            birth_date: string | null;
          };
          const eldest = ((rows ?? []) as Row[])
            .filter((r) => r.birth_date)
            .sort((a, b) => (a.birth_date! < b.birth_date! ? -1 : 1))[0];
          if (eldest) {
            const words = (eldest.full_name ?? "").trim().split(/\s+/);
            root = usernameRoot(
              eldest.first_name || words[0] || "",
              eldest.last_name || words[1] || "",
              eldest.birth_date,
            );
          }
        }
        if (familyId) {
          const { data: fam, error: fErr } = await admin
            .from("families_meta")
            .select("id, head_profile_id")
            .eq("id", familyId)
            .maybeSingle();
          if (fErr) throw fErr;
          if (!fam) throw new Error("La familia indicada no existe");
          if (fam.head_profile_id)
            throw new Error("Esta familia ya tiene un adulto responsable con cuenta");
        }

        const username = await uniqueUsername(admin, root);
        const tempPassword = randomPassword(12);
        // El login (src/lib/username.ts) pasa el usuario a minúsculas.
        const email = `${username.toLowerCase()}@${SYNTHETIC_DOMAIN}`;

        // 4a. Crear el usuario de Auth (auto-confirmado, sin envío de correo).
        const { data: createdUser, error: cErr } = await admin.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            username,
            full_name: guardianName,
            must_change_password: true,
            assigned_role: "family",
          },
        });
        if (cErr || !createdUser?.user)
          throw new Error(cErr?.message ?? "No se pudo crear el usuario");
        newUserId = createdUser.user.id;

        // 4b. Asegurar username en el perfil (handle_new_user ya lo intenta desde
        //     la metadata; este update es idempotente y a prueba de fallos).
        const { error: uErr } = await admin
          .from("profiles")
          .update({ username })
          .eq("id", newUserId);
        if (uErr) throw uErr;

        // 4c. Vincular / crear la familia y enganchar a los jugadores.
        if (familyId) {
          const { data: linked, error: hErr } = await admin
            .from("families_meta")
            .update({ head_profile_id: newUserId })
            .eq("id", familyId)
            .is("head_profile_id", null) // evita pisar a otro tutor (carrera)
            .select("id");
          if (hErr) throw hErr;
          if (!linked || linked.length === 0)
            throw new Error("Esta familia ya tiene un adulto responsable con cuenta");
        } else {
          const { data: fam, error: famErr } = await admin
            .from("families_meta")
            .insert({ head_profile_id: newUserId, head_email: email })
            .select("id")
            .single();
          if (famErr || !fam) throw new Error(famErr?.message ?? "No se pudo crear la familia");
          familyId = fam.id;
          createdFamilyId = fam.id;
        }
        if (playerIds.length > 0) {
          const { error: lErr } = await admin
            .from("players")
            .update({ family_id: familyId })
            .in("id", playerIds);
          if (lErr) throw lErr;
        }

        // 4d. Guardar las credenciales para que el admin las reparta.
        const { error: credErr } = await admin.from("provisioned_credentials").insert({
          user_id: newUserId,
          player_id: playerIds[0] ?? null,
          family_id: familyId,
          username,
          temp_password: tempPassword,
          child_name: childName || null,
          created_by: callerId,
        });
        if (credErr) throw credErr;

        created.push({
          playerId: playerIds[0],
          playerIds,
          childName: childName || undefined,
          username,
          tempPassword,
        });
      } catch (e) {
        // Deshacer: primero desvincular la familia creada, luego borrar el usuario.
        if (createdFamilyId) {
          await admin.from("players").update({ family_id: null }).eq("family_id", createdFamilyId);
          await admin.from("families_meta").delete().eq("id", createdFamilyId);
        }
        if (newUserId) {
          await admin
            .from("families_meta")
            .update({ head_profile_id: null })
            .eq("head_profile_id", newUserId);
          await admin.auth.admin.deleteUser(newUserId);
        }
        failed.push({
          playerId: playerIds[0],
          childName: p.childName,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return json({ created, failed }, 200);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
